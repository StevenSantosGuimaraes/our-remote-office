import uuid
from django.conf import settings
from django.db import models


class OfficeRoom(models.Model):
    name = models.CharField(max_length=100)
    slug = models.SlugField(unique=True)
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="owned_rooms"
    )
    invite_code = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.name} ({self.slug})"


class Desk(models.Model):
    THEME_CHOICES = [
        ("minimal", "Minimalista Madeira"),
        ("dev", "Setup Dev Dual-Monitor"),
        ("gamer", "RGB Neon"),
        ("plant", "Biofílico com Plantas"),
    ]

    room = models.ForeignKey(OfficeRoom, on_delete=models.CASCADE, related_name="desks")
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="desks"
    )
    pos_x = models.IntegerField(default=150)
    pos_y = models.IntegerField(default=150)
    theme = models.CharField(max_length=30, choices=THEME_CHOICES, default="dev")
    desk_color = models.CharField(max_length=20, default="#3b82f6")
    status_note = models.CharField(max_length=80, blank=True, default="Disponível para papo")

    class Meta:
        unique_together = ("room", "owner")

    def __str__(self):
        return f"Mesa de {self.owner.username} em {self.room.name}"
