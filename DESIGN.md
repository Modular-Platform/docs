# Modular Platform design direction

Source: the owner's approved Assembly logo, coral/apricot palette, request for a
Modular Platform landing page, and TanStack as a reference for a family of tools.
Apply the [anti-slop core](https://github.com/miqdadbadjuber/anti-slop/blob/main/antislop.md)
in DURING mode, as selected in this conversation. This is project direction, not a
global skill installation.

Reading this as: a landing page for Unreal Engine developers, with the approved
blocky identity. ENERGY 2 / RHYTHM 3 / MOTION 1.

- Identity: independent, focused Unreal Engine modules that fit into Blueprint and C++ projects.
- Palette: coral #E65B47, apricot #F6AB64, ink #292321, ivory #FAF7F2.
- Text: ink on ivory; ivory on ink. Use a darker coral for links on light backgrounds.
- Typography: a bold system sans reflects the substantial logo shapes; familiar system body text keeps technical reading comfortable and avoids font downloads.
- Composition: a large asymmetric introduction, a module list, one query-sharing diagram, then a reading list. Each section answers a different visitor question.
- Spacing: generous around the introduction, compact in module and documentation lists; whitespace separates purpose rather than filling the page.
- Corners: modest rounded corners echo the logo. Buttons remain rectangular rather than pill-shaped.
- Illustration: use the approved logo, real editor captures for the Workbench and Query Definition node, and a labeled HTML diagram for query sharing. The diagram is an explanation; the editor images are actual product captures.
- Motion: hover/focus feedback and user-triggered execution highlights in the Blueprint teaching model. Highlights explain which event fired; there is no looping decoration or scroll reveal, and reduced motion is respected.
- Explainer video: a 45-second silent, captioned diagram animation in the query section (`public/videos/`). It plays only when the visitor starts it (no autoplay, no loop), has a poster frame, and a "What the video shows" list as its text alternative. Its editor shots are the same real captures as the guide; everything else in it is labeled diagram.
- Product truth: Query is 0.1.0 beta, UE 5.8, Win64. Steam is in development. No listing URL, price, customer claim, testimonial, benchmark, or promised release date is invented.
- Navigation: existing Query guides, the actual GitHub organization, the on-page module list, and the existing Markdown exports.
- Themes: honor the existing starlight-theme preference and system theme; provide an accessible native selector on the landing page.
- Accessibility: visible keyboard focus, native links and select, 44px minimum standalone controls, descriptive image text, no horizontal page overflow, reduced-motion support.

The logo is the owner's approved asset. Product previews are captured from the
actual editor. The default workflow starts with Query Definitions and Workbench
generation; raw request wiring and C++ are optional advanced paths.
The live Blueprint example is an explicitly labeled browser teaching model with
local fixtures. Its graph grid supports orientation while panning, its pin colors
identify execution/data roles, and its highlights explain loading/data/error
events. It uses native controls, supports keyboard panning and view controls, and
keeps the normal setup to User Id plus Run. Failure/refresh controls are optional.
It does not load a Blueprint VM or make HTTP requests. Browser automation remains
disabled at the owner's request; source/build checks and automated simulation
tests are used, and the missing browser click-through is reported as a limit.
Plugin guides remain the source for documentation;
the site-owned index is the plain-text counterpart of the landing page.
