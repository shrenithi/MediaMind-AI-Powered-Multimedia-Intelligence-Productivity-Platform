# MediaMind REST API Reference

Base URL: `http://localhost:8080/api/v1` (Swagger UI available at `/swagger-ui.html`).

## Authentication & User Profile
| Method | Endpoint | Description |
|---|---|---|
| POST | `/auth/register` | Register a new user account |
| POST | `/auth/login` | Authenticate and issue JWT access + refresh tokens |
| POST | `/auth/refresh` | Rotate refresh token and issue new access token |
| POST | `/auth/logout` | Revoke refresh token(s) |
| POST | `/auth/forgot-password` | Issue password reset token |
| POST | `/auth/reset-password` | Reset password with token |
| GET | `/users/me` | Get authenticated user profile & preferences |
| PUT | `/users/me` | Update profile details |
| POST | `/users/me/avatar` | Upload profile picture |
| PUT | `/users/me/preferences` | Update theme, summary, reminder preferences |
| POST | `/users/me/change-password` | Change password |

## Content Library & Processing
| Method | Endpoint | Description |
|---|---|---|
| POST | `/contents/upload` | Upload audio/video/meeting recording (`multipart/form-data`) |
| POST | `/contents/youtube` | Submit YouTube URL + optional fallback transcript |
| GET | `/contents` | Search, filter, paginate, and sort user's library |
| GET | `/contents/{id}` | Get content metadata & latest processing job |
| PUT | `/contents/{id}` | Update title, category, folder, tags, favorite, archive |
| POST | `/contents/{id}/retry` | Retry failed processing |
| GET | `/contents/{id}/jobs` | List processing jobs for content |
| GET | `/contents/{id}/media` | Stream uploaded media file |
| DELETE | `/contents/{id}` | Delete content and stored file |
| GET/POST/DELETE | `/folders`, `/folders/{id}` | Manage user folders |
| GET | `/tags` | List user tags |

## Transcripts, Summaries, Notes & Bookmarks
| Method | Endpoint | Description |
|---|---|---|
| GET | `/contents/{id}/transcript` | Get transcript & segments (`?search=`) |
| PATCH | `/transcript-segments/{segmentId}/highlight` | Toggle segment highlight |
| PATCH | `/contents/{id}/speakers/{speakerId}` | Rename speaker display name |
| GET/POST/DELETE | `/contents/{id}/bookmarks`, `/bookmarks/{id}` | Manage timestamped bookmarks |
| GET | `/contents/{id}/summaries` | List summaries for content |
| POST | `/contents/{id}/summaries/generate` | Generate/regenerate summary (`?summaryType=`) |
| PUT | `/summaries/{summaryId}` | Edit and save summary |
| GET | `/contents/{id}/notes` | List structured notes |
| POST | `/contents/{id}/notes/generate` | Regenerate structured notes |
| PUT | `/notes/{noteId}` | Edit notes, personal notes, or bookmark |

## AI Study Assistant, Quizzes & Flashcards
| Method | Endpoint | Description |
|---|---|---|
| GET | `/contents/{id}/conversations` | List AI Q&A conversations |
| POST | `/contents/{id}/ask` | Ask grounded question with timestamp citations |
| GET | `/contents/{id}/quizzes`, `/study/quizzes` | List quizzes |
| POST | `/contents/{id}/quizzes/generate` | Generate quiz (`difficulty`, `questionType`, `questionCount`) |
| POST | `/quizzes/{quizId}/submit` | Submit quiz answers and receive score & weak areas |
| GET | `/contents/{id}/flashcards`, `/study/flashcards` | List flashcards |
| POST | `/contents/{id}/flashcards/generate` | Generate flashcards |
| PATCH | `/flashcards/{id}/review` | Record Easy / Hard / Mastered review |
| GET | `/study/progress` | Get quiz & flashcard learning progress |

## Meeting Intelligence, Tasks, Search, Notifications & Exports
| Method | Endpoint | Description |
|---|---|---|
| GET | `/meetings`, `/contents/{id}/meeting` | Get meeting minutes & decisions |
| POST | `/contents/{id}/meeting/analyze` | Re-run meeting analysis |
| GET | `/action-items`, `/contents/{id}/action-items` | List extracted action items |
| POST | `/action-items/{id}/convert-task` | Convert action item into a Task |
| GET/POST/PUT/PATCH/DELETE | `/tasks`, `/tasks/{id}`, `/tasks/{id}/status` | Full task & deadline CRUD |
| GET | `/dashboard` | Real-time stats, charts, recent activity, deadlines |
| GET | `/search?q=...` | Global search across all user artifacts |
| GET/PATCH/POST | `/notifications`, `/notifications/{id}/read`, `/notifications/read-all` | Notification center |
| GET | `/exports/contents/{id}/transcript.txt` | Export transcript as TXT |
| GET | `/exports/contents/{id}/transcript.pdf` | Export transcript as PDF |
| GET | `/exports/summaries/{id}/pdf` | Export summary as PDF |
| GET | `/exports/notes/{id}/pdf` | Export notes as PDF |
| GET | `/exports/contents/{id}/meeting.pdf` | Export Meeting Minutes PDF |
| GET | `/exports/action-items.pdf` | Export Action Items report PDF |
| GET | `/exports/quiz-performance.pdf` | Export Quiz Performance report PDF |
