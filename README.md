# 둥실둥실 프론트엔드

React와 Vite로 제작 화면을 제공하고 Vercel에서 정적 사이트를 배포합니다. 브라우저의 `/api/*` 요청은 Vercel을 통해 EC2의 Nginx·Gunicorn·Django로 전달됩니다. Django가 브라우저 세션과 CSRF를 확인하고 MySQL, AI Worker, 비공개 S3 결과물을 관리합니다.

## 로컬 실행

Node.js 22.12 이상을 사용합니다.

```bash
npm ci
npm run dev
```

[로컬 프론트엔드](http://localhost:5173)

기본 개발 모드에서는 모의 생성이 동작합니다. 로컬 Django와 연결하려면 `.env.generation.example`을 참고해 `.env.local`에 `VITE_PODCAST_API_BASE_URL=/`를 설정합니다. Vite 프록시는 기본적으로 `http://127.0.0.1:8000`으로 요청을 전달합니다. 개발 서버의 주소가 다르면 `PODCAST_DEV_BACKEND_ORIGIN`에 해당 HTTP 출처를 설정하고 Vite를 재시작합니다.

## Vercel Production과 Preview

1. Vercel에서 프론트엔드 GitHub 레포를 가져와 **Vite**로 설정합니다. 별도 프론트엔드 레포이므로 루트는 레포 최상위입니다. Node.js 22.x, 설치 `npm ci`, 빌드 `npm run build`, 출력 `dist`를 사용합니다.
2. **Settings → Environment Variables**에서 환경별 값을 설정합니다.
   - **Production**의 `PODCAST_BACKEND_ORIGIN`에는 운영 Django 앞단의 실제 HTTPS 출처를 넣습니다. 스킴과 호스트까지만 입력하고 `/api` 경로나 인증 정보는 제외합니다.
   - **Preview**에는 테스트용 HTTPS 백엔드 출처를 따로 지정합니다. 백엔드가 준비되기 전에는 해당 Preview 배포를 사용하지 않습니다.
   - 각 환경의 `VITE_PODCAST_API_BASE_URL`은 `/`를 사용합니다. 이 앱의 프로덕션 빌드는 브라우저의 현재 출처로 요청합니다.
3. Vercel의 **Production Branch**를 운영으로 승인한 브랜치에 연결합니다. 기존 흐름에서는 `feat/`에서 작업해 `develop`로 검증한 뒤 `main`을 운영 승격용으로 사용할 수 있습니다. Preview는 검증할 브랜치에 연결합니다.
4. 환경변수 적용 후 해당 환경을 재배포합니다. 환경변수 변경은 새 빌드에 반영됩니다. AI 키, DB 비밀번호, AWS 자격 증명은 백엔드 서버에서 관리합니다.

[환경변수 적용 방법](https://vercel.com/docs/environment-variables/managing-environment-variables)

### API 프록시

`vercel.mjs`는 빌드 시 선택된 환경의 `PODCAST_BACKEND_ORIGIN`을 읽습니다. `/api/*`의 경로를 유지해 Django에 전달하고 API와 정적 에셋을 SPA fallback에서 제외합니다. API 전체에서 Vercel 외부 rewrite 캐시를 끄고 `no-store`를 설정합니다.

Django에는 프론트엔드의 실제 HTTPS Production·Preview 주소를 `CSRF_TRUSTED_ORIGINS`에 등록합니다. 응답의 `Set-Cookie`와 요청의 `Cookie`, `X-CSRFToken`, `Range` 헤더가 프록시를 통과해야 합니다. 쿠키는 공개 프론트엔드 주소에서 사용할 수 있도록 호스트 전용으로 유지합니다. Preview 주소가 달라지면 실제 사용 주소를 허용 목록에 추가합니다.

[Vercel Rewrite와 캐시](https://vercel.com/docs/routing/rewrites)

### 배포 후 확인

- 기사를 입력한 뒤 생성과 상태 조회가 되는지 확인합니다. 다른 브라우저에서는 같은 작업의 결과 접근이 거부돼야 합니다.
- 결과 화면을 같은 탭에서 새로고침해 대본과 작업이 복원되는지 확인합니다. 브라우저의 임시 초안과 작업 정보가 남아 있어야 합니다.
- MP3 재생·일시 정지·탐색, 문장 강조와 클릭 이동, MP3·TXT 다운로드를 확인합니다. 탐색 시 네트워크 도구에서 `Range`와 `206 Partial Content`를 확인합니다.
- 완료 후 1시간이 지나면 결과 접근이 종료되고 직접 호출한 결과 API가 `410`을 반환하는지 확인합니다.
- 입력 크기 초과·사용량 초과 메시지와 `Retry-After` 동작을 확인합니다. POST 응답을 잃은 경우 재시도는 사용자가 직접 수행하며, 새로고침은 요청을 자동으로 재전송하지 않습니다.

## CI와 로컬 검증

GitHub Actions는 `develop`·`main` 대상 PR과 `develop` 변경에 CI를 실행합니다. GitHub의 브랜치 보호에서 **Frontend CI**를 병합 전 확인으로 지정할 수 있습니다. Vercel 프로젝트의 Git 연결은 별도로 설정합니다.

```bash
npm ci
npm test
npm run lint
npm run build
```

테스트는 모의 API와 가상 Vercel 출처를 사용합니다.
