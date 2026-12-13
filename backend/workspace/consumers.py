from channels.generic.websocket import AsyncJsonWebsocketConsumer


class OfficeConsumer(AsyncJsonWebsocketConsumer):
    async def connect(self):
        user = self.scope.get("user")
        if not user or user.is_anonymous:
            await self.close(code=4001)
            return

        self.room_slug = self.scope["url_route"]["kwargs"]["slug"]
        self.group_name = f"office_{self.room_slug}"
        self.user_id = str(user.id)
        self.username = user.username

        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

        await self.channel_layer.group_send(
            self.group_name,
            {
                "type": "broadcast_event",
                "payload": {
                    "event": "user_joined",
                    "user_id": self.user_id,
                    "username": self.username,
                    "x": 200,
                    "y": 200,
                },
            },
        )

    async def disconnect(self, close_code):
        if hasattr(self, "group_name"):
            await self.channel_layer.group_send(
                self.group_name,
                {
                    "type": "broadcast_event",
                    "payload": {
                        "event": "user_left",
                        "user_id": self.user_id,
                    },
                },
            )
            await self.channel_layer.group_discard(self.group_name, self.channel_name)

    async def receive_json(self, content):
        event_type = content.get("event")
        if event_type == "move":
            await self.channel_layer.group_send(
                self.group_name,
                {
                    "type": "broadcast_event",
                    "payload": {
                        "event": "move",
                        "user_id": self.user_id,
                        "username": self.username,
                        "x": content.get("x", 200),
                        "y": content.get("y", 200),
                    },
                },
            )
        elif event_type == "desk_updated":
            await self.channel_layer.group_send(
                self.group_name,
                {
                    "type": "broadcast_event",
                    "payload": {
                        "event": "desk_updated",
                        "desk": content.get("desk"),
                    },
                },
            )

    async def broadcast_event(self, event):
        await self.send_json(event["payload"])
