# Multi-Version Update Runbook

Use this checklist whenever Mojang releases a new Java `year.drop` (e.g., `26.4`) or Bedrock version (e.g., `26.70`).

## 1. Verify Live Versions First
1. Check official release notes for Java (`minecraft.wiki` / `docs.architectury.dev` / Modrinth GeckoLib) and Bedrock (`feedback.minecraft.net` changelog).
2. Confirm any breaking JSON schema rules (e.g., Bedrock `format_version`, block component syntax, `@minecraft/server` semver).

## 2. Update Single Source of Truth (`spec/branding.json`)
1. Update `versions.java` (`target_minecraft`, `architectury_api`, `fabric_api`, `neoforge`, `geckolib`).
2. Update `versions.bedrock` (`target_minecraft`, `min_engine_version`, `block_format_version`, `script_server_version`, `script_ui_version`).

## 3. Regenerate & Validate Both Editions
```bash
# Regenerate Bedrock 26.x & Java 26.x data/assets from spec/
python3 tools/generate_bedrock.py
python3 tools/generate_java_data.py

# Run strict schema + asset + cross-reference validator
python3 tools/validate_all.py

# Run end-to-end Bedrock gameplay simulation & Aternos tick-budget stress tests
node --import ./tests/registerMock.mjs tests/run_gameplay_tests.mjs

# Package Bedrock .mcaddon release
python3 tools/package_mcaddon.py
```

## 4. Add Stonecutter Target (Java)
1. Add the new drop entry to `java/stonecutter.gradle` and update `java/gradle.properties`.
2. Push to trigger `.github/workflows/ci.yml` to compile both Fabric and NeoForge JARs on Java 25.
