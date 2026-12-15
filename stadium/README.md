# Navbahor 3D Stadium — Virtual Ticket Booking Platform

Interactive 3D stadium exploration and virtual ticket booking platform for **Navbahor Central Stadium** (*Navbahor Markaziy Stadioni*) in Namangan, Uzbekistan.

---

## What's new (3D realism & UX update)

- **Realistic stadium**: one continuous terraced oval bowl with aisles, stair strips, outer facade, running track with lanes, striped pitch, goals with nets, LED advertising boards, floodlight towers, a live scoreboard, trees, city skyline and mountains.
- **Day / Night** toggle (floodlit match under the stars).
- **Sit in the seat**: pick a seat → *Seat View* places the camera at real seated eye height. Drag to look around (head-turn limits), scroll/pinch to zoom, arrow keys / WASD to turn, `Esc` to stand up. Spectators sit in booked seats, the rest of the bowl is filled with decorative seats and fans, and players run on the pitch.
- **Cinematic camera** flights with easing between every view level.
- **Sign in / Sign up** redesigned: live validation, password strength meter, show/hide password, Caps-Lock hint, rate limiting, safe `?next=` redirects, one-click demo accounts.
- Pages needing an account (`/my-tickets`, `/admin`) redirect to sign-in and return afterwards (`src/proxy.ts`).
- Your seat cart is kept through sign-in and page refreshes.
- Smooth page transitions, scroll-reveal animations, animated navbar, toasts.

Tip: add `?q=low` to `/stadium` (e.g. `http://localhost:3000/stadium?q=low`) for lighter shadows on weak GPUs.
