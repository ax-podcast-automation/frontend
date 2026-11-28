## 로컬 실행

```bash
npm ci
npm run dev
```

[http://localhost:5173](http://localhost:5173)

## 실제 팟캐스트 생성

Django와 AI Worker를 실행한 뒤, `frontend/.env.local`에 아래 값을 넣고 개발 서버를 다시 시작합니다.

```dotenv
VITE_PODCAST_API_BASE_URL=/
```
