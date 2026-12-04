# Android Build Credentials (Local)

Keep Google Play service-account JSON files in this directory for local EAS
submission. Credential files are intentionally ignored by Git.

The production submit profile expects the file configured in `mobile/eas.json`:

```text
credentials/android/gen-lang-client-0112539052-4af606a93e78.json
```

Obtain a replacement key from Google Cloud or the Play Console and place it at
that path locally. Never commit the JSON file or paste its private key into
source, logs, issues, or chat.
