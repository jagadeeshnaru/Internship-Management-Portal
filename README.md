# MindMerge TalentBridge - Internship Management System

Part 1 creates the MERN foundation for authentication and user management.

## Tech Stack

- Frontend: React, React Router, Tailwind CSS, Axios
- Backend: Node.js, Express.js, JWT, bcrypt.js
- Database: MongoDB, Mongoose

## Project Structure

```text
client/
  src/
    api/
    components/
    context/
    layouts/
    pages/
    routes/
server/
  src/
    config/
    controllers/
    middleware/
    models/
    routes/
    utils/
```

## API Endpoints

Auth routes are available at the root paths below and also under `/api/auth`.

- `POST /register`
- `POST /login`
- `POST /logout`
- `GET /profile`
- `PUT /update-profile`
- `POST /forgot-password`

## Setup

1. Install backend dependencies:

```bash
cd server
npm install
copy .env.example .env
```

2. Update `server/.env`:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/mindmerge_talentbridge
JWT_SECRET=replace_this_with_a_long_random_secret
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
```

3. Install frontend dependencies:

```bash
cd ../client
npm install
copy .env.example .env
```

4. Start MongoDB locally, then run both apps from the project root:

```bash
npm run dev
```

You can still run the apps in separate terminals when needed:

```bash
cd server
npm run dev
```

```bash
cd client
npm run dev
```

The frontend runs at `http://localhost:5173` and the backend runs at `http://localhost:5000`.
During local development, the frontend calls `/api` and Vite proxies those requests to the backend, so browser code is not tied to an absolute backend URL.

## Authentication Notes

- Passwords are hashed with `bcryptjs`.
- JWTs are signed with `JWT_SECRET`.
- Protected routes use the `Authorization: Bearer <token>` header.
- Users can register and log in as `student`, `mentor`, or `admin`.
- The React dashboard route is protected and redirects anonymous users to login.
"# Internship-Management-System" 
