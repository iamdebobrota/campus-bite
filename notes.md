
1. README.
2. Deploy frontend
3. Backend
4. Connect the supabase with production app
5. Configure the env and CORS
6. Test the live application before submission.

-----
1. Test the frontend and backend locally
2. Push code on github
3. Keep dependencies in `requirements.txt`
    - generate the file `pip freeze > requirements.txt`
    - `pip install -r requirements.txt`
4. Add .env and .venv to .gitignore
5. Create a .env.example with placeholder values
6. make sure backend has a health or start endpoint


RENDER:
- 
- `uvicorn app.main:app --host 0.0.0.0 --port $PORT`


VERCEL:
- 