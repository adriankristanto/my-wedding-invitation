# 0003: Strict React-to-Canvas Game World Boundary

- **Status**: Accepted
- **Date**: 2026-12-06

## Context

React is a UI library that is designed to manage the DOM. If we store the game state using React, React will re-render the entire game world every time something changes in the game, which will slow down the game and make it unplayable.

## Decision

React will only be used to manage the accessible UI shell, e.g., the RSVP page, the intro page, forms, modal, buttons, etc. React will also manage the container that holds the game canvas, but React will not manage the game world itself.

A separate game engine, likely Phaser.js, will manage the game world.

Since React will only manage the UI, e.g., the RSVP page, and the container will only manage the game, we'll need a way to communicate between the two, since we need to, e.g., tell React that the game is finished and the RSVP button should be shown. We'll create several callbacks that will be called by the game engine on specific events, e.g., when the game is finished. For example, 

```ts
// React → Game (commands)
interface GameInstance {
  pause(): void;
  resume(): void;
  destroy(): void;
}
// Game → React (events via typed callbacks)
interface GameCallbacks {
  onDialogueRequested(dialogueId: string): void;
  onRsvpReached(): void;
}
```

Then, we can pass in the callbacks to the game engine when we mount the game, and the game engine will call the callbacks when the events happen.

```tsx
useEffect(() => {
  const game = mountGame(containerRef.current!, {
    onDialogueRequested: (id) => setDialogueId(id),
    onRsvpReached: () => setRsvpOpen(true),
  });
  return () => game.destroy(); // cleans up cleanly, even in StrictMode!
}, []);
```

## Alternatives Considered

- **Use vanilla JavaScript and a game engine**: React is easier to use when implementing UI components, since it's declarative, when compared to vanilla JavaScript. So, it's less likely to introduce bugs, e.g., unsync'ed states, and easier to maintain in the long run.
- **Use React to manage the game world**: React is not designed to manage a game world, and it will be slow and unplayable if we use React to manage the game world.
- **use a `CustomEvent` to manage communication between React and the game engine**: which uses untyped string as event name, which is error-prone and not type-safe 
- **use a state management library, e.g., Zustand, to manage the shared state**, which could be referred to by both React and the game engine, which could raise the issue that we tried to avoid earlier, i.e., React re-rendering the entire game world every time something changes in the game.
- **use a pub/sub library, e.g., mitt, to manage the communication between React and the game engine**, which could work since mitt is quite simple and it is possible to make the event name type-safe, but we'll try to minimise dependencies whenever possible.

## Consequences

### Positive
- Better developer experience when implementing UI components, since React is declarative and easier to use than vanilla JavaScript.
- Better performance when rendering the game world, since React will not re-render the entire game world every time something changes in the game.

### Trade-offs & Mitigations
- I need to be careful when deciding which to be managed by React and which to be managed by the game engine. Mitigations: Keep zero React imports inside the game module and only emit coarse events (like dialogue or RSVP triggers), never per-frame positions.
- Every interaction needs to have a corresponding callbacks and events, which could add up to a lot of boilerplate code. Mitigations: keep the callbacks small and type-safe.
- I need to be careful when implementing clean up since React StrictMode will call the cleanup function twice. Mitigations: Make sure the cleanup function is idempotent, e.g., calling `game.destroy()` twice should not throw an error.