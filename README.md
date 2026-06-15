# 🌐 P2P WebShare — Direct Browser-to-Browser File Transfer

> Drop a file, get a link, share it. The file streams **directly** from your browser to theirs — no server ever touches your data.

![WebRTC](https://img.shields.io/badge/WebRTC-Data_Channels-blue)
![React](https://img.shields.io/badge/React-19-61DAFB)
![Node.js](https://img.shields.io/badge/Node.js-Express-339933)
![Socket.io](https://img.shields.io/badge/Socket.io-Signaling-010101)
![AES-256-GCM](https://img.shields.io/badge/Encryption-AES--256--GCM-green)
![License](https://img.shields.io/badge/License-MIT-yellow)

---

## 📋 Table of Contents

- [What is P2P WebShare?](#-what-is-p2p-webshare)
- [Live Demo](#-live-demo)
- [Features](#-features)
- [How It Works](#-how-it-works)
- [Architecture](#-architecture)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Getting Started (Setup)](#-getting-started)
- [Deployment](#-deployment)
- [Security Model](#-security-model)
- [Demo Video](#-demo-video)
- [License](#-license)
- [Credits](#-credits)

---

## 💡 What is P2P WebShare?

P2P WebShare is a **lightweight, decentralized file-sharing web app** built for the MARS Open Projects 2026 (Web Dev — Problem Statement 2).

Traditional file sharing uploads your file to a server, then the receiver downloads it from that server. **P2P WebShare skips the middleman entirely.** Your file goes straight from your browser to the receiver's browser over a direct WebRTC connection.

The signaling server only helps the two browsers find each other (like exchanging phone numbers). It **never sees, stores, or processes** any of your file data.

**No accounts. No file size limits. No cloud storage. Just a direct, encrypted pipe between two browsers.**

---

## 🔗 Live Demo

| Service | URL |
|---------|-----|
| **Frontend** | [https://client-sage-pi-57.vercel.app](https://client-sage-pi-57.vercel.app) |
| **Signaling Server** | [https://p2p-webshare-signaling-2s8o.onrender.com](https://p2p-webshare-signaling-2s8o.onrender.com) |

> **To test locally**, follow the [Getting Started](#-getting-started) section below.


---

## 🚀 Features

### ✅ Core Features (MVP)

| Feature | Description |
|---------|-------------|
| **Drag & Drop Upload** | Drop any file into the browser to start sharing — generates a unique room link + QR code |
| **WebRTC Direct Transfer** | Files stream peer-to-peer via WebRTC data channels. Zero server involvement in data transfer |
| **SHA-256 Chunk Verification** | Every 16 KB chunk is cryptographically hashed before and after transfer — guaranteed zero corruption |
| **Real-Time Progress** | Live transfer percentage, speed (MB/s), and estimated time remaining |
| **Graceful Disconnect** | If either user closes their tab, the other is notified immediately — no crashes or freezes |
| **Auto-Download** | Once all chunks arrive and pass verification, the file automatically downloads on the receiver's end |

### 🌟 Advanced Features (Brownie Points)

| Feature | Description |
|---------|-------------|
| **🗄️ Large File Support (>500 MB)** | Uses the **Origin Private File System (OPFS)** + Streams API to bypass browser RAM limits. Chunks are written directly to disk instead of being held in memory |
| **🔐 Zero-Knowledge Encryption** | Files are encrypted in-browser with **AES-256-GCM** (Web Crypto API). The decryption key lives only in the URL hash fragment (`#key=...`), which is **never sent to the server** per the HTTP spec |
| **🔄 Auto-Resume** | If the connection drops mid-transfer, the app tracks the last verified chunk index and resumes from there — no restart from 0% |

### ✨ UI & Design

- **Premium glassmorphism** — frosted glass cards with subtle backdrop blur
- **Outfit font** — clean geometric typeface (Google Fonts)
- **Animated gradient headings** — continuously shifting indigo → purple → pink
- **Glowing background orbs** — soft ambient light effects
- **Micro-interactions** — hover lifts, icon scaling, glow effects on feature cards
- **Particle background** — floating particles for visual depth

---

## 🔄 How It Works

A step-by-step walkthrough of a typical file transfer:

```
1. SENDER drops a file         →  SHA-256 hash is computed for the full file
2. Room is created             →  Signaling server assigns a unique Room ID
3. SENDER shares the link      →  Link includes room ID + encryption key in URL hash
4. RECEIVER opens the link     →  Joins the room via Socket.io signaling
5. WebRTC handshake            →  Offer → Answer → ICE candidates exchanged
6. P2P connection established  →  Direct data channel between the two browsers
7. File is chunked (16 KB)     →  Each chunk encrypted (AES-GCM) → hashed (SHA-256) → sent
8. RECEIVER decrypts & verifies →  Each chunk is decrypted, hash-checked, stored
9. Transfer complete           →  Full file hash verified → auto-download triggered 🎉
```

---

## 🏗️ Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                      SENDER BROWSER                          │
│  ┌─────────┐  ┌───────────┐  ┌────────────┐  ┌───────────┐ │
│  │ DropZone │→│ FileReader │→│ AES-GCM    │→│ WebRTC    │ │
│  │         │  │ + Chunker  │  │ Encrypt    │  │ DataChannel│─┼──── Direct P2P ────┐
│  └─────────┘  └───────────┘  └────────────┘  └───────────┘ │                     │
└──────────────────────────────────────────────────────────────┘                     │
         │ Signaling (offer/answer/ICE)                                             │
         ▼                                                                          ▼
┌──────────────────┐                                    ┌───────────────────────────┐
│ SIGNALING SERVER │                                    │    RECEIVER BROWSER       │
│ Node.js+Socket.io│◄── Signaling ──────────────────────│  ┌───────────┐            │
│ (never sees file │                                    │  │ Decrypt + │→ Auto-     │
│  data)           │                                    │  │ Verify    │  Download  │
└──────────────────┘                                    │  └───────────┘            │
                                                        └───────────────────────────┘
```

---

## 🛠️ Tech Stack

| Layer | Technology | Purpose |
|-------|------------|---------|
| **Frontend** | React 19 + Vite 8 | UI and build tooling |
| **Styling** | Tailwind CSS v4 | Utility-first CSS framework |
| **P2P** | Raw WebRTC API | `RTCPeerConnection` + `RTCDataChannel` for direct browser-to-browser transfer |
| **Signaling** | Node.js + Express + Socket.io | Coordinates the initial WebRTC handshake |
| **Hashing** | Web Crypto API (SHA-256) | Chunk and file integrity verification |
| **Encryption** | Web Crypto API (AES-256-GCM) | End-to-end file encryption |
| **Large Files** | OPFS (Origin Private File System) | Bypasses RAM limits for big files |
| **QR Code** | qrcode.react | Scannable share links |
| **Routing** | React Router v7 | Client-side page navigation |

---

## 📂 Project Structure

```
p2p-webshare/
│
├── client/                            # 🖥️  React frontend (Vite)
│   ├── index.html                     #     Entry HTML (loads Outfit font)
│   ├── package.json                   #     Frontend dependencies
│   └── src/
│       ├── main.jsx                   #     React entry point
│       ├── App.jsx                    #     Router + layout
│       ├── styles/
│       │   └── index.css              #     Design tokens, animations, glassmorphism
│       ├── pages/
│       │   ├── HomePage.jsx           #     Landing page with hero + feature grid
│       │   ├── SendPage.jsx           #     Sender: drop file, get share link
│       │   └── ReceivePage.jsx        #     Receiver: auto-connect, download
│       ├── components/
│       │   ├── DropZone.jsx           #     Drag-and-drop file upload area
│       │   ├── FileCard.jsx           #     File name/size/type display
│       │   ├── ProgressBar.jsx        #     Transfer progress + speed + ETA
│       │   ├── ConnectionStatus.jsx   #     WebRTC connection state indicator
│       │   ├── ShareLink.jsx          #     Copy link + QR code
│       │   ├── ParticleBackground.jsx #     Ambient floating particles
│       │   ├── Navbar.jsx             #     Top navigation bar
│       │   └── Footer.jsx             #     Page footer
│       ├── hooks/
│       │   ├── useSocket.js           #     Socket.io client connection
│       │   ├── useWebRTC.js           #     WebRTC lifecycle (offer/answer/ICE)
│       │   └── useFileTransfer.js     #     Chunking, hashing, encrypt/decrypt, send/receive
│       └── utils/
│           ├── crypto.js              #     SHA-256 hashing + AES-256-GCM encrypt/decrypt
│           ├── chunker.js             #     File splitting and reassembly
│           └── formatters.js          #     Human-readable file sizes and speeds
│
├── server/                            # ⚙️  Node.js signaling server
│   ├── package.json                   #     Backend dependencies
│   └── src/
│       ├── index.js                   #     Express + Socket.io entry point
│       ├── signaling.js               #     WebRTC signaling event handlers
│       └── roomManager.js             #     Room creation, joining, cleanup
│
├── .gitignore
└── README.md                          #     You are here!
```

---

## ⚡ Getting Started

### Prerequisites

Make sure you have these installed:

- **Node.js** v18 or higher — [Download here](https://nodejs.org/)
- **npm** v9 or higher (comes with Node.js)

You can check your versions:
```bash
node -v    # Should print v18.x or higher
npm -v     # Should print 9.x or higher
```

---

### Step 1 — Clone the Repository

```bash
git clone https://github.com/<your-username>/p2p-webshare.git
cd p2p-webshare
```

---

### Step 2 — Start the Signaling Server

Open a terminal and run:

```bash
cd server
npm install
npm run dev
```

✅ Server will start on **`http://localhost:3001`**

> This is the signaling server. It only coordinates the WebRTC handshake — it never sees your files.

---

### Step 3 — Start the Frontend

Open a **second terminal** and run:

```bash
cd client
npm install
npm run dev
```

✅ Frontend will start on **`http://localhost:5173`**

---

### Step 4 — Try It Out!

1. Open **`http://localhost:5173`** in your browser
2. Click **"Start Sharing"**
3. Drag & drop any file into the drop zone
4. Copy the generated share link (or scan the QR code)
5. Open that link in a **second browser tab or window**
6. Watch the file transfer live — directly between the two tabs! 🎉
7. The file auto-downloads on the receiver's side when complete

> **Tip:** For the best demo, open the share link in a different browser (e.g., Chrome → Firefox) or on a different device on the same network.

---

## 🌐 Deployment

The application is currently deployed and live:

| Service | Platform | URL |
|---------|----------|-----|
| **Frontend** | Vercel | [https://client-sage-pi-57.vercel.app](https://client-sage-pi-57.vercel.app) |
| **Signaling Server** | Render | [https://p2p-webshare-signaling-2s8o.onrender.com](https://p2p-webshare-signaling-2s8o.onrender.com) |

### Frontend → Vercel (Free)

1. Push your code to GitHub
2. Go to [vercel.com](https://vercel.com) → Import your repo
3. Set the root directory to `client`
4. Framework preset: **Vite**
5. Build command: `npm run build`
6. Output directory: `dist`
7. Add environment variable:
   ```
   VITE_SIGNALING_SERVER=https://p2p-webshare-signaling-2s8o.onrender.com
   ```
8. Click **Deploy** ✅

### Backend → Render (Free)

1. Go to [render.com](https://render.com) → New Web Service
2. Connect your GitHub repo
3. Set the root directory to `server`
4. Build command: `npm install`
5. Start command: `npm start`
6. Add environment variable:
   ```
   CLIENT_URL=https://client-sage-pi-57.vercel.app
   ```
7. Click **Create Web Service** ✅

> **Alternative hosting:** You can also use [Railway](https://railway.app), [Fly.io](https://fly.io), or any Node.js host for the backend.


---

## 🔐 Security Model

| Layer | How It Works |
|-------|-------------|
| **Zero-Knowledge Server** | The signaling server only relays WebRTC offers, answers, and ICE candidates. It never receives, reads, or stores file data |
| **End-to-End Encryption** | Every chunk is encrypted with **AES-256-GCM** before leaving the sender's browser |
| **Key Distribution** | The encryption key is embedded in the URL hash fragment (`#key=...`). Per the HTTP spec, hash fragments are **never sent to the server** — only the receiver's browser can read it |
| **Chunk Integrity** | Every 16 KB chunk is **SHA-256 hashed** on the sender side and re-verified on the receiver side. Any mismatch halts the transfer |
| **Full File Verification** | After all chunks arrive, the entire file's SHA-256 hash is compared against the original to guarantee nothing was lost or corrupted |

---

## 🎥 Demo Video

> 📹 **A short screen recording demonstrating a live file transfer between two browser windows.**

[👉 **Watch the Demo Video**](#)

(https://drive.google.com/drive/folders/14D-f2E7RQ9Xrhtci_4FxrMRbKBgfJB98?usp=sharing)

**What the demo shows:**
1. Opening the app and clicking "Start Sharing"
2. Dropping a file into the upload zone
3. Copying the generated share link
4. Opening the link in a second browser window
5. Watching the real-time progress as the file transfers directly P2P
6. The file auto-downloading on the receiver's side

---

## 📝 License

MIT License — See [LICENSE](LICENSE) for details.

---

## 🙌 Credits

**MARS Open Projects 2026** — Web Development, Problem Statement 2

Built with ❤️ using WebRTC, React, and Node.js.
#   - P 2 P - W e b - S h a r e - D i r e c t - B r o w s e r - t o - B r o w s e r - F i l e - T r a n s f e r  
 #   - P 2 P - W e b - S h a r e - D i r e c t - B r o w s e r - t o - B r o w s e r - F i l e - T r a n s f e r  
 