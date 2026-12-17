# Security policy

## Report privately

Email [anyheroespro@margergesplus.com](mailto:anyheroespro@margergesplus.com) with the subject **Security report — anyheroespro**. English and Arabic reports are welcome. Do not post sensitive details in a public issue, pull request or discussion.

Include only what is needed to understand the issue:

- The affected panel version, Premiere build, operating system and component.
- What happened, the expected behavior and what data or project state may be affected.
- A minimal example using a disposable project or synthetic data, if available.
- A way to contact you for follow-up.

Do not send passwords, API keys, service-account files, client projects, raw transcripts or unredacted logs. If a credential was exposed, revoke or rotate it with the provider immediately. Removing it from a message or file is not enough.

## Versions and updates

Check the [latest release](https://github.com/margergesplus/anyheroespro/releases/latest) and [changelog](CHANGELOG.md). Report the exact version you used, even if an update is available. Do not risk a production project to reproduce a problem.

## Working safely

- Review the installer before running it. It enables unsigned CEP extensions and replaces the installed panel. Only install packages and companion engines from sources you trust.
- Keep credentials outside source control. Confirm what each optional cloud service receives before sending material.
- Check the active sequence, work on a copy and review the target before confirming changes. A checkpoint inside a project is not a separate project backup.

For ordinary bugs with no sensitive details, [open a public issue](https://github.com/margergesplus/anyheroespro/issues/new/choose).
