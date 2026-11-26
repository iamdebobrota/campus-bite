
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


----
# POST Deployment testing - Smoke testing
- [ ] frontend website open
- backend /health returns success
- Swagger /docs opens
- user can register/login
- user can place order

---
- Render 502 error -> check Start command, logs, port 
- Database connection error -> DATABASE_URL and creds
- CORS
- Frontend API error
- Missing ENV 

----
# Demo
- Introduce the project and its purpose
- SHow custumer login and order placement
- SHow owner dashboard and order updates
- show partner workflow
- demonstrate ai feature
- explain deployment and known limitations

---
# submission
- Github link
- live frontend url -vercel
- live backend url - render - https://campus-bite-rjzi.onrender.com
- api documentation url - https://campus-bite-rjzi.onrender.com/docs
- Updated README.
- Demo accounts or approved access instructions.
- Screenshots or demo video, if requested 

----
1. Understand the requirements
2. Plan your project
    - Break down the features
    - Design the database - Schema/collections, fields, relations, api contract, 
    - Plan the APIs - list the endpoints and responsiblities
    - Design the UI - 
    - Plan the project structure - organize the frontend and backend codebase