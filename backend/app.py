from dotenv import load_dotenv
from flask import Flask
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from flask_migrate import Migrate
from config import Config
from models import db
from routes import api_bp
load_dotenv()


app = Flask(__name__)
app.config.from_object(Config)


# migrations
migrate = Migrate(app, db)

db.init_app(app)
jwt = JWTManager(app)
CORS(app, resources={r"/*": {"origins": app.config["CORS_ORIGINS"]}})

app.register_blueprint(api_bp)