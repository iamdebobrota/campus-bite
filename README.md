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
- Frontend (Vercel): https://campus-bite-frontend-phi.vercel.app
- API (Render): https://campus-bite-rjzi.onrender.com
- Database: Supabase project (private)

## Demo accounts
| Role | Email | Password |
| --- | --- | --- |
| Customer | customer@campusbite.com | password123 |
| Owner | owner1@campusbite.com/owner2@campusbite.com | password123 |
| Partner | delivery1@campusbite.com/delivery2@campusbite.com | password123 |

## Local setup
### Backend
cd backend && python -m venv .venv && source .venv/bin/activate

pip install -r requirements.txt

cp .env.example .env  # fill DATABASE_URL, JWT_SECRET, GEMINI_API_KEY

uvicorn app.main:app --reload


### Frontend
- cd frontend && npx serve .  # or python -m http.server
OR
- open the index.html in liver server
Set API_BASE_URL to http://127.0.0.1:8000

## Environment variables
### Render
- DATABASE_URL (Supabase)
- JWT_SECRET
- JWT_ALGORITHM
- JWT_EXPIRE_MINUTES
- GEMINI_API_KEY
- CORS_ORIGINS=https://your.vercel.app
- GEMINI_API_KEY=API_KEY
- GEMINI_MODEL=gemini-2.5-flash
- AI_REQUESTS_PER_HOUR=10

### Vercel
- API_BASE_URL=https://campus-bite-rjzi.onrender.com

## Features
- JWT RBAC (customer / restaurant_owner / delivery_partner)
- Order lifecycle + dummy payment ledger
- Return/refund owner approval
- Menu CRUD, stats, partner assign
- AI order insights (Gemini, rate limited)
- Profile images via URL at register (no upload)

## Known limitations
- No real payments, maps, websockets, or file uploads
