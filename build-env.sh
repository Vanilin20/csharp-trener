# Куди складати збірку (короткий шлях, бо Windows не любить довгих).
export ArtifactsPath="${ArtifactsPath:-$PWD/artifacts}" UseArtifactsOutput=true DOTNET_CLI_TELEMETRY_OPTOUT=1
