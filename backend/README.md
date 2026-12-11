# Backend Project

folder strcutre 
```
project/
├── app.py              # Factory: creates & configures the Flask app, registers blueprints
├── config.py           # Environment-specific settings (DB URI, keys, debug flags)
├── models.py           # SQLAlchemy models = your table schemas + relationships
├── routes.py           # All API endpoints (GET/POST/PUT/DELETE) — your controllers
├── utils.py            # Reusable helpers: pagination, filtering, response wrappers
├── run.py              # Dev entry point: imports app, calls app.run()
└── requirements.txt    # Pinned dependencies for reproducible installs   
```

``` pwsh
./venv/Scripts/activate # activate the virutal enviroment before working
```