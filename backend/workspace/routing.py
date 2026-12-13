from django.urls import re_path
from .consumers import OfficeConsumer

websocket_urlpatterns = [
    re_path(r"^ws/office/(?P<slug>[\w-]+)/$", OfficeConsumer.as_asgi()),
]
