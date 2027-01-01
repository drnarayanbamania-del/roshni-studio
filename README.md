<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Freebuff Desktop finalization

Open this extracted project folder in Freebuff Desktop and paste the instructions from `FREEBUFF_FINALIZE_PROMPT.md`. The prompt explicitly requires preserving all existing features and the research-first niche discovery workflow, then checking the Render and signed Android release configuration. Do not put Gemini or signing secrets into chat or source control.

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/2bae3bf2-b142-4e2d-ab6d-98cd2703da25

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Copy `.env.example` to `.env` and set `GEMINI_API_KEY` in `.env` (never commit `.env`).
3. Run the app:
   `npm run dev`


## Research-first niche and idea discovery

Roshni Studio now has a dedicated **Research & Discover New Niches** action in Today Studio.

The flow is deliberately gated:
1. The server runs live Google Search trend research first.
2. Research covers current post/Reel patterns, image and visual styles, hooks, engagement triggers, emerging sub-niches and content gaps.
3. Only after research returns usable findings does the server ask Gemini to create niche opportunities and original post/image ideas.
4. The UI displays the research brief, extracted source links, niche opportunities, and six content ideas.
5. You can select a suggested niche or send an idea into the post topic field.

The `/api/discover-ideas` endpoint fails closed if live research returns no usable findings. It does not silently invent a generic trend report. Search citations may be unavailable for some responses; the UI warns when no source links were extracted. Treat ideas labelled "Creative hypothesis" as recommendations to test, not verified trends.

### Environment
Set `GEMINI_API_KEY` in the hosting provider's secret/environment settings. The feature uses the Google GenAI Interactions API with the Google Search tool; it requires a model/account that supports both.


## Android APK build (Capacitor)

This project is configured for a Capacitor Android wrapper while retaining the existing React UI.

### Important architecture requirement
The APK bundles the React frontend only. The Express/Gemini backend runs separately on Render. Never put `GEMINI_API_KEY` in the Android app, source ZIP, or a Vite `VITE_*` variable. Configure it only in Render's private environment variables.

### Deploy the backend to Render
This repository includes `render.yaml` as a Render Blueprint. To deploy:
1. Push this project to a GitHub repository you control.
2. In Render, choose **New + > Blueprint**, connect the repository, and select the `render.yaml` file.
3. When prompted, add `GEMINI_API_KEY` as a secret environment variable. Do not commit it to GitHub.
4. Deploy the service. Render will assign a public HTTPS URL, for example `https://roshni-studio-api.onrender.com`.
5. Verify the service by opening `https://YOUR-RENDER-URL/api/health`. It should return `{"status":"ok"}`.

The Render free instance may sleep after inactivity and take time to wake up. For a production app that needs consistently fast responses, use an always-on paid instance.

### Build a signed Android release APK on Windows
**Prerequisites:** Node.js 22 LTS, Android Studio with Android SDK installed, Java JDK (Android Studio's bundled JDK is fine), and a connected internet connection for the first Gradle build.

1. Open PowerShell in this project folder.
2. Generate a private signing keystore once. Keep it backed up securely; losing it can prevent you from publishing future updates signed with the same app identity:
   ```powershell
   keytool -genkeypair -v -keystore roshni-release-key.jks -keyalg RSA -keysize 2048 -validity 10000 -alias roshni
   ```
3. Set the signing passwords in the current PowerShell session. Use your own values locally; do not paste real passwords into chat or commit them to source control.
4. Build the signed release APK (replace the URL with your actual Render service URL):
   ```powershell
   $env:ROSHNI_KEYSTORE_PASSWORD = 'YOUR_KEYSTORE_PASSWORD'
   $env:ROSHNI_KEY_PASSWORD = 'YOUR_KEY_PASSWORD'
   .\build-android-release.ps1 -BackendUrl 'https://YOUR-RENDER-URL' -KeystorePath '.\roshni-release-key.jks' -KeyAlias 'roshni'
   ```
5. The signed APK should be generated at `android/app/build/outputs/apk/release/app-release.apk`.

The release script builds the web frontend with `VITE_API_BASE_URL` set to your Render URL, syncs Capacitor, configures the Android release signing block, and runs Gradle's `assembleRelease` task. It does not upload your keystore or passwords anywhere.

### Testing and release notes
- The APK requires internet access and a working Render backend for AI research and generation.
- Google Search/Gemini requests execute on Render; the API key remains server-side.
- The research-first niche discovery workflow remains in place: live trend research must succeed before niche and idea generation proceeds.
- Keep the same keystore and alias for future app updates. Never commit `.jks`/`.keystore` files or signing passwords.
- This source package does not contain the Android SDK or a precompiled APK. The signed APK must be built on a Windows/macOS/Linux machine configured with Android Studio and Android SDK.


## Optional free AI fallback (Gemini primary)

Roshni Studio can use OpenRouter's free-only model router as a backup for **content generation** when Gemini generation fails or is rate-limited. Configure `OPENROUTER_API_KEY` in Render Environment (server-side only). The default `OPENROUTER_FREE_MODEL=openrouter/free` selects an available free model. You can override the model with another currently listed OpenRouter free model ID, but keep it free-only (for example, a model ID ending in `:free`) to avoid paid usage.

Important limitations:
- OpenRouter free models are rate-limited and may be temporarily unavailable; they are a best-effort fallback, not a production uptime guarantee. OpenRouter currently documents a 50-request/day free-variant limit for accounts that have not purchased credits; limits and availability can change.
- Live trend research remains Gemini-only because this project uses Gemini's Google Search tool. If Gemini research fails, Roshni Studio stops and shows an error instead of inventing trends or generating unsupported niche ideas. The free fallback only takes over **after successful live research**, for discovery idea generation, post generation, caption remixing, and weekly-plan generation.
- Reference-image post generation can be routed to a free model that supports image input; if no compatible free endpoint is available, the request fails clearly.
- Never place `OPENROUTER_API_KEY` or `GEMINI_API_KEY` in frontend variables (`VITE_*`), source control, the APK, or chat.

Official references: [OpenRouter free model variants](https://openrouter.ai/docs/guides/routing/model-variants/free), [Free Models Router](https://openrouter.ai/docs/cookbook/get-started/free-models-router-playground), [model fallbacks](https://openrouter.ai/docs/guides/routing/model-fallbacks).
