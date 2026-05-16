# Privacy Policy

Open Browser Operator (OBO) lets local tools and AI agents control the Chromium browser where the OBO extension is installed.

## What OBO Collects

OBO does not collect, store, sell, or transmit personal data to an OBO-operated cloud service.

## What OBO Can Access Locally

When you run OBO, local tools can request browser-control actions through the local OBO server. Depending on the command, OBO can access:

- Open tab titles and URLs
- Accessibility snapshots of pages
- Extracted page text and links
- Screenshots
- User-triggered browser interactions such as click, type, scroll, navigation, file upload, and JavaScript evaluation

This data is returned to the local command or agent that called OBO.

## Network Behavior

The extension connects to the local OBO server, usually:

```text
ws://127.0.0.1:3333/ws
```

The CLI connects to the same local server, usually:

```text
http://127.0.0.1:3333
```

OBO does not require an OBO account and does not upload browser content to an OBO backend.

## Browser Login State

OBO operates the browser you already use. That means websites may behave as if you are logged in, because the browser itself is logged in.

OBO does not copy your cookies into a separate browser and does not ask you for website passwords.

## User Control

You can stop OBO at any time by:

- Stopping the local `obo` server
- Clicking `Pause` in the extension popup
- Disabling or uninstalling the extension

## Limited Use

OBO uses browser data only to provide the browser-control features requested by the user through their local OBO server and chosen local tool or agent.

OBO's use of information received from Chrome APIs adheres to the Chrome Web Store User Data Policy, including the Limited Use requirements.

OBO does not sell user data, use user data for advertising, use user data to determine creditworthiness, or transfer user data for purposes unrelated to its browser-control functionality.

## Contact

For privacy or security questions, open an issue in the project repository.
