# 0002: Use React, Tailwind CSS, and Semantic HTML for Accessibility

- **Status**: Accepted
- **Date**: 2026-12-06

## Context

I assume that most guests will access the wedding invitation game on a mobile device, probably low- to mid-range phones, so the game must be performant. I also want to use this opportunity to learn web accessibility best practices.

## Decision

I've decided to build the UI shell (including navigation, form, and other components) using the following technologies: React for the frontend, Tailwind CSS for styling, and semantic HTML elements to help with accessibility (a11y). I'm also targeting [WCAG 2.1 AA](https://www.w3.org/TR/WCAG21/) compliance, so I will also be using `eslint-plugin-jsx-a11y` + `axe-core` in CI to help me identify and fix accessibility issues. I will also use semantic HTML elements (e.g., `<header>`, `<main>`, `<footer>`, `<nav>`, `<section>`, `<article>`, `<aside>`, `<h1>`-`<h6>`, `<p>`, `<ul>`/`<ol>`/`<li>`, `<form>`/`<label>`/`<input>`/`<button>`) to help screen readers and other assistive technologies understand the structure and content of the page.

## Alternatives Considered

- **Using a different frontend framework (e.g., Vue.js or Angular)**: I am most familiar with React, so it will be easier for me to develop and maintain the application. The deadline for the wedding is fixed (and quite close), so I want to use a framework that I know well to avoid delays.
- **Using vanilla CSS**: Initially, I considered using vanilla CSS to strengthen my CSS skills, but due to the time constraints, I decided to use Tailwind CSS. I also know that tailwind CSS is more popular in the industry.
- **Using UI component libraries (e.g., Material UI or Bootstrap)**: I want to learn how to build accessible components from scratch, so I decided not to use a CSS framework with pre-built components.

## Consequences

### Positive

- I use React because I'm very familiar with it, so it helps me move quickly and focus on learning accessibility best practices rather than learning a new framework.
- Tailwind CSS doesn't abstract away the underlying HTML and CSS, so I can learn how to write semantic HTML and accessible CSS while still using a utility-first framework; also, I don't need to style from scratch using vanilla CSS, so I feel that Tailwind CSS is a good balance between learning and productivity.

### Trade-offs & Mitigations

- I will definitely need to learn to implement many accessibility patterns and best practices, which will take time. Mitigations: I will start with the most important accessibility patterns and best practices, and then gradually implement more as I learn them. I will also use accessibility testing tools (e.g., axe) to help me identify and fix accessibility issues.
