import re
from typing import List
from app.shared.llm_adapter import LlmAdapter
from app.shared.schemas import QuizQuestionDto, QuizRequest, QuizResponse
from app.shared.text_utils import split_sentences
from app.topic_extraction.extractor import extract_keywords_and_topics

_llm = LlmAdapter()


def generate_quiz(req: QuizRequest) -> QuizResponse:
    if _llm.is_external_enabled():
        llm_data = _llm.chat_json(
            "Generate a quiz strictly grounded in the transcript.",
            f"Title: {req.title}\nDifficulty: {req.difficulty}\nType: {req.question_type}\nCount: {req.question_count}\n"
            f"Transcript:\n{req.transcript_text[:16000]}\n"
            "Return JSON with key 'questions': list of {question_index, question_type (MCQ|TRUE_FALSE|SHORT_ANSWER), "
            "question_text, options (list[str]), correct_answer, explanation, topic}.",
        )
        if llm_data and isinstance(llm_data.get("questions"), list) and llm_data["questions"]:
            parsed = [QuizQuestionDto(**q) for q in llm_data["questions"][: req.question_count]]
            return QuizResponse(title=f"Quiz: {req.title}", questions=parsed)

    sentences = [s for s in split_sentences(req.transcript_text) if len(s.split()) >= 6]
    keywords, topics = extract_keywords_and_topics(req.transcript_text, top_k=15)
    fallback_pool = keywords + ["scalability", "architecture", "efficiency", "validation", "workflow", "consistency"]

    questions: List[QuizQuestionDto] = []
    if not sentences:
        return QuizResponse(title=f"Quiz: {req.title}", questions=[])

    types_cycle = (
        [req.question_type]
        if req.question_type != "MIXED"
        else ["MCQ", "TRUE_FALSE", "SHORT_ANSWER"]
    )

    for i in range(min(req.question_count, max(len(sentences), 1))):
        src = sentences[i % len(sentences)]
        q_type = types_cycle[i % len(types_cycle)]
        topic = topics[i % len(topics)] if topics else (keywords[i % len(keywords)].title() if keywords else "Core Concept")

        # Find a meaningful keyword in the sentence to quiz on
        words_in_src = re.findall(r"\b[a-zA-Z]{4,}\b", src)
        target = next((w for w in words_in_src if w.lower() in [k.lower() for k in keywords]), None)
        if not target and words_in_src:
            target = max(words_in_src, key=len)
        if not target:
            target = "concept"

        if q_type == "MCQ":
            blanked = re.sub(rf"\b{re.escape(target)}\b", "______", src, count=1, flags=re.IGNORECASE)
            distractors = [k for k in fallback_pool if k.lower() != target.lower()][:3]
            options = [target] + distractors
            # Deterministic rotation so correct answer isn't always option A
            shift = i % len(options)
            options = options[shift:] + options[:shift]
            questions.append(
                QuizQuestionDto(
                    question_index=i,
                    question_type="MCQ",
                    question_text=f"Complete the statement from the recording: \"{blanked}\"",
                    options=options,
                    correct_answer=target,
                    explanation=f"In the transcript, the statement reads: \"{src}\"",
                    topic=topic,
                )
            )
        elif q_type == "TRUE_FALSE":
            is_true = (i % 2 == 0)
            statement = src
            if not is_true and len(fallback_pool) > 1:
                alt = next((k for k in fallback_pool if k.lower() != target.lower()), "unrelated")
                statement = re.sub(rf"\b{re.escape(target)}\b", alt, src, count=1, flags=re.IGNORECASE)
            questions.append(
                QuizQuestionDto(
                    question_index=i,
                    question_type="TRUE_FALSE",
                    question_text=f"True or False: {statement}",
                    options=["True", "False"],
                    correct_answer="True" if is_true else "False",
                    explanation=f"Source transcript states: \"{src}\"",
                    topic=topic,
                )
            )
        else:  # SHORT_ANSWER
            blanked = re.sub(rf"\b{re.escape(target)}\b", "______", src, count=1, flags=re.IGNORECASE)
            questions.append(
                QuizQuestionDto(
                    question_index=i,
                    question_type="SHORT_ANSWER",
                    question_text=f"What term or concept fills the blank in: \"{blanked}\"?",
                    options=[],
                    correct_answer=target,
                    explanation=f"Transcript context: \"{src}\"",
                    topic=topic,
                )
            )

    return QuizResponse(title=f"Quiz: {req.title} ({req.difficulty.title()})", questions=questions)
