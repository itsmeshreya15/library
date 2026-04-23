# Library Management System

A beginner-friendly library management project built with Node.js, Express, and plain HTML/CSS/JavaScript.

**Live demo:** [https://library-xdel.onrender.com](https://library-xdel.onrender.com)

## Features

- Add books with title, author, and number of copies
- View all books and available copies
- Borrow books for a user
- Return borrowed books
- Data persists in `data/store.json`

## Run Project

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start server:
   ```bash
   npm start
   ```
3. Open:
   [http://localhost:3000](http://localhost:3000)

## Deploy on Render (public URL, not localhost)

1. Push this folder to a **GitHub** repository (repo root should contain `package.json` and `src/`).
2. Go to [Render](https://render.com) → sign in with GitHub.
3. **New** → **Web Service** → select your repository.
4. Use these settings:
   - **Runtime:** Node
   - **Build command:** `npm install`
   - **Start command:** `npm start`
   - **Instance type:** Free (optional)
5. Click **Create Web Service**. When the deploy finishes, open the URL Render shows (for example `https://your-app.onrender.com`).

**Optional – persist data across deploys:** On the free tier, the filesystem is often reset when the service redeploys or spins down. To keep `store.json` on a disk, in the Render dashboard add a **Persistent Disk**, mount it (for example) at `/data`, then add an environment variable:

- **Key:** `DATA_DIR`
- **Value:** `/data`

The app will read and write `store.json` inside that folder.

**Alternative:** You can use **New → Blueprint** and point Render at `render.yaml` in this repo for the same web service settings.

## Project Structure

- `src/server.js` - API and server logic
- `public/` - Frontend files
- `data/store.json` - Local data storage
