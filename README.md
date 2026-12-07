# Document.io

**Document.io** is a streamlined tool for capturing, annotating, and documenting websites. Whether you’re building tutorials, managing workflows, or documenting app interfaces, document.io makes the process easy and collaborative.

> ⚠️ Under intense rework! UI/UX rehaul and security improvements in progress.


#### New Hub

<img width="1440" height="775" alt="image" src="https://github.com/user-attachments/assets/7c57177f-fc9f-48ad-8c85-777512b4b5d9" />

#### Current 

![screely-1736026302681](https://github.com/user-attachments/assets/9391e071-c759-479b-940e-3f2414e3b5c0) 

A companion app is required to add and view annotations on websites. It lives in this repo under [`companion/`](./companion) — [you can set it up from here.](./companion/README.md#-quick-start)

~Live demo: https://document-io.tech/~

~(The demo is restricted to 'GET' requests. You can't add, update, or delete any documentations)~



## 🎯 Motivation

- Simplify the process of documenting web-based workflows, user interfaces, and tutorials.
- Enable teams to share and collaborate on detailed website documentation.
- Provide an easy-to-use platform for knowledge transfer, application onboarding, idea generation and more.

## 🚀 Features

- **Capture Website Components**: Document UI elements on any web page.
- **Quick & Easy Annotations**: Simply right-click on any element and annotate it on the fly!
- **Add Annotations**: Use a Markdown editor to add detailed notes.
- **Collaborative Documentation**: Share your annotations with your team to speed up workflows and clarify designs.
 
## 📦 Getting Started

### Prerequisites
- **Node.js** v24+: [Download Node.js](https://nodejs.org/)
- **Docker** (running): [Download Docker](https://www.docker.com/products/docker-desktop/)

### Quick start

```bash
git clone https://github.com/Sanjay-George/document.io.git
cd document.io
make dev        # Windows: npm run dev
```

Open `http://localhost:3000`. `Ctrl+C` stops the dev servers.

`make dev` creates missing `.env` files from `.env.example`, installs missing dependencies, starts MongoDB + Mongo Express via Docker Compose, then runs the backend and the Next.js ui together.

| make         | npm (Windows)   | What it does                                  |
| ------------ | --------------- | --------------------------------------------- |
| `make dev`   | `npm run dev`   | Set up and start everything                   |
| `make setup` | `npm run setup` | Only create `.env` files and install deps     |
| `make stop`  | `npm run stop`  | Stop the MongoDB containers                   |

Run a single service with `npm run dev:server` (root) or `npm run dev` (in `ui/`).

### Configuration

- **Ports:** backend on `PORT` in `.env` (default `5001`), ui on `3000`. If you change `PORT`, update `NEXT_PUBLIC_API_URL` in `ui/.env`.
- **MongoDB:** user `root`, password `example`. To change it, edit `MONGO_INITDB_ROOT_PASSWORD` in `docker-compose.yml` and `MONGO_PASSWORD` in `.env`. Mongo Express runs at `http://localhost:8081`.



 Enjoy documenting 🎉




<!--

## 📷 Screenshots 

### 1. **Editor in Action**

#### a. Custom Context Menu to Open Editor Panel
*Right-click on the target element on the page to reveal a custom context menu item for annotation.*

![Screenshot 2024-09-16 at 08 31 21](https://github.com/user-attachments/assets/2e5d67f0-70b2-4172-8145-68c0a3495852)

<br />


#### b. Editor Panel
*Once the editor is activated, you can add notes, voice memos, and highlights to any element. The editor is resizable.*

![Screenshot 2024-09-16 at 08 30 52](https://github.com/user-attachments/assets/94498daf-50cf-4d8a-b1eb-517a12ffd5d2)

<br />


### 2. **Collaboration Platform**
*Collaborate with your team seamlessly—share annotations, add comments, and manage documentations together.*


#### a. Landing page

<img width="1426" alt="image" src="https://github.com/user-attachments/assets/0676d1df-721d-4928-9fe8-bc0cde099b1b">

<br />

#### b. Documentations page
![image](https://github.com/user-attachments/assets/c04c5b4e-852f-41d5-a52d-b03ef64d1397)


-->
