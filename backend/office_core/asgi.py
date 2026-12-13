import os

from django.core.asgi import get_asgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "office_core.settings")

# Inicializa o Django PRIMEIRO antes de importar models, middlewares ou rotas
django_asgi_app = get_asgi_application()

from channels.routing import ProtocolTypeRouter, URLRouter
from workspace.middleware import JWTAuthMiddleware
import workspace.routing

application = ProtocolTypeRouter({
    "http": django_asgi_app,
    "websocket": JWTAuthMiddleware(
        URLRouter(workspace.routing.websocket_urlpatterns)
    ),
})
