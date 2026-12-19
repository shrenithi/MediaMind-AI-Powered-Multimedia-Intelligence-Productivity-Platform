import re
from typing import List, Tuple
from sklearn.feature_extraction.text import TfidfVectorizer
import numpy as np

from app.shared.text_utils import split_sentences


def extract_keywords_and_topics(text: str, top_k: int = 10) -> Tuple[List[str], List[str]]:
    """Extracts top TF-IDF keywords and multi-word topic phrases from transcript text."""
    sentences = split_sentences(text)
    if not sentences:
        return [], []

    try:
        vec = TfidfVectorizer(
            stop_words="english",
            ngram_range=(1, 2),
            max_features=80,
            token_pattern=r"(?u)\b[a-zA-Z][a-zA-Z0-9-]{2,}\b",
        )
        matrix = vec.fit_transform(sentences)
        scores = np.asarray(matrix.sum(axis=0)).ravel()
        terms = vec.get_feature_names_out()
        ranked = [terms[i] for i in scores.argsort()[::-1]]
    except ValueError:
        words = re.findall(r"\b[a-zA-Z]{4,}\b", text.lower())
        ranked = list(dict.fromkeys(words))

    keywords: List[str] = []
    topics: List[str] = []
    for term in ranked:
        if " " in term and len(topics) < min(6, top_k):
            topics.append(term.title())
        elif " " not in term and len(keywords) < top_k:
            keywords.append(term)
        if len(keywords) >= top_k and len(topics) >= 5:
            break

    if not topics:
        topics = [k.title() for k in keywords[:5]]

    return keywords[:top_k], topics[:6]


def extract_definitions(text: str, limit: int = 6) -> List[str]:
    sentences = split_sentences(text)
    patterns = [
        r"\bis defined as\b",
        r"\brefers to\b",
        r"\bmeans\b",
        r"\bis a\b",
        r"\bare a\b",
        r"\bknown as\b",
        r"\bstands for\b",
    ]
    defs: List[str] = []
    for s in sentences:
        if any(re.search(p, s, re.IGNORECASE) for p in patterns) and 25 <= len(s) <= 280:
            defs.append(s)
            if len(defs) >= limit:
                break
    return defs


def extract_examples(text: str, limit: int = 5) -> List[str]:
    sentences = split_sentences(text)
    patterns = [r"\bfor example\b", r"\bfor instance\b", r"\bsuch as\b", r"\be\.g\.\b", r"\bimagine\b", r"\bconsider\b"]
    examples: List[str] = []
    for s in sentences:
        if any(re.search(p, s, re.IGNORECASE) for p in patterns):
            examples.append(s)
            if len(examples) >= limit:
                break
    return examples
