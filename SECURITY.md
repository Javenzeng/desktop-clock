# Security Policy

## Supported version

The current supported stable line is **v1.3.0**.

## Reporting a vulnerability

Please do not publish exploit details in a public issue.

If GitHub private vulnerability reporting is available for this repository, use **Report a vulnerability**. Otherwise, contact the maintainer through the GitHub profile first and coordinate a private disclosure channel before sharing sensitive technical details.

For non-sensitive bugs, use the normal issue tracker.

## Security posture

WhenDeck is designed to run locally without an account, cloud dependency or telemetry by default. Electron renderer access is constrained through the preload boundary and main-process validation; security-sensitive changes should preserve those boundaries.

The v1.3.0 release removes the previous personal-email contact capability from the runtime and uses fixed project-level GitHub links for normal feedback.
