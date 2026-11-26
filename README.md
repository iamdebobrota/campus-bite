# CampusBite

Campus restaurant ordering with customer, kitchen, and delivery dashboards.

## Tech stacks
- Frontend:	HTML, CSS, Vanilla JavaScript
- Backend:	Python, FastAPI
- ORM: SQLAlchemy
- Database:	PostgreSQL (Supabase)
- AI Integration:	Gemini API
- Frontend Deployment:	Vercel
- Backend Deployment:	Render



## Live URLs
- Frontend (Vercel): https://...
- API (Render): https://campus-bite-rjzi.onrender.com
- Database: Supabase project (private)

## Demo accounts
| Role | Email | Password |
| --- | --- | --- |
| Customer | demo@c... | ... |
| Owner | owner@c... | ... |
| Partner | rider@c... | ... |

## Local setup
### Backend
cd backend && python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env  # fill DATABASE_URL, JWT_SECRET, GEMINI_API_KEY
uvicorn app.main:app --reload

### Frontend
cd frontend && npx serve .  # or python -m http.server
Set API_BASE_URL to http://127.0.0.1:8000

## Environment variables
### Render
- DATABASE_URL (Supabase)
- JWT_SECRET
- GEMINI_API_KEY
- CORS_ORIGINS=https://your.vercel.app

### Vercel
- CAMPUS_BITE_API=https://your.onrender.com

## Features
- JWT RBAC (customer / restaurant_owner / delivery_partner)
- Order lifecycle + dummy payment ledger
- Return/refund owner approval
- Menu CRUD, stats, partner assign
- AI order insights (Gemini, rate limited)
- Profile images via URL at register (no upload)

## Known limitations
- No real payments, maps, websockets, or file uploads