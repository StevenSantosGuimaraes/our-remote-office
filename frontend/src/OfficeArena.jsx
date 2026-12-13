import React, { useEffect, useRef, useState } from 'react';
import { Room, RoomEvent } from 'livekit-client';
import api from './api';

const PROXIMITY_RADIUS = 160;
const WS_BASE = import.meta.env.VITE_WS_URL || 'ws://localhost:8000';

const THEME_ICONS = {
  minimal: '🪵',
  dev: '💻',
  gamer: '🎮',
  plant: '🪴',
};

export default function OfficeArena({ session, onLeave }) {
  const { jwtToken, username, livekitToken, livekitUrl, room } = session;

  const [myPos, setMyPos] = useState({ x: 220, y: 220 });
  const [peers, setPeers] = useState({});
  const [desks, setDesks] = useState(room.desks || []);
  const [micMuted, setMicMuted] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState('Conectando áudio seguro...');
  const [nearbyUsers, setNearbyUsers] = useState([]);

  // Personalização da própria mesa
  const myDesk = desks.find((d) => d.owner_username === username) || {};
  const [theme, setTheme] = useState(myDesk.theme || 'dev');
  const [deskColor, setDeskColor] = useState(myDesk.desk_color || '#3b82f6');
  const [statusNote, setStatusNote] = useState(myDesk.status_note || 'Disponível');

  const wsRef = useRef(null);
  const lkRoomRef = useRef(null);
  const myPosRef = useRef(myPos);
  myPosRef.current = myPos;

  // 1. Conexão WebSocket (Django Channels) para movimento e atualização de mesas
  useEffect(() => {
    const ws = new WebSocket(`${WS_BASE}/ws/office/${room.slug}/?token=${jwtToken}`);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ event: 'move', x: myPosRef.current.x, y: myPosRef.current.y }));
    };

    ws.onmessage = (e) => {
      const data = JSON.parse(e.data);
      if (data.event === 'move' || data.event === 'user_joined') {
        if (data.username === username) return;
        setPeers((prev) => ({
          ...prev,
          [data.user_id]: { username: data.username, x: data.x, y: data.y },
        }));
      } else if (data.event === 'user_left') {
        setPeers((prev) => {
          const copy = { ...prev };
          delete copy[data.user_id];
          return copy;
        });
      } else if (data.event === 'desk_updated' && data.desk) {
        setDesks((prev) => {
          const filtered = prev.filter((d) => d.id !== data.desk.id);
          return [...filtered, data.desk];
        });
      }
    };

    return () => ws.close();
  }, [room.slug, jwtToken, username]);

  // 2. Conexão LiveKit (WebRTC DTLS-SRTP) para voz
  useEffect(() => {
    const lkRoom = new Room({ adaptiveStream: true, dynacast: true });
    lkRoomRef.current = lkRoom;

    lkRoom.on(RoomEvent.TrackSubscribed, (track) => {
      if (track.kind === 'audio') {
        const el = track.attach();
        document.body.appendChild(el);
      }
    });

    lkRoom.on(RoomEvent.TrackUnsubscribed, (track) => {
      track.detach().forEach((el) => el.remove());
    });

    lkRoom
      .connect(livekitUrl, livekitToken, { autoSubscribe: false })
      .then(async () => {
        await lkRoom.localParticipant.setMicrophoneEnabled(true);
        setVoiceStatus('🔒 Voz DTLS-SRTP Ativa');
      })
      .catch(() => setVoiceStatus('⚠️ Falha ao conectar servidor de mídia'));

    return () => {
      lkRoom.disconnect();
    };
  }, [livekitUrl, livekitToken]);

  // 3. Cálculo de proximidade e inscrição seletiva de áudio
  useEffect(() => {
    const lkRoom = lkRoomRef.current;
    if (!lkRoom || lkRoom.state !== 'connected') return;

    const closeNames = [];
    lkRoom.remoteParticipants.forEach((participant) => {
      const peer = peers[participant.identity];
      if (!peer) return;

      const dist = Math.hypot(peer.x - myPos.x, peer.y - myPos.y);
      const isClose = dist <= PROXIMITY_RADIUS;
      if (isClose) closeNames.push(peer.username);

      participant.audioTrackPublications.forEach((pub) => {
        if (pub.isSubscribed !== isClose) {
          pub.setSubscribed(isClose);
        }
      });
    });

    setNearbyUsers(closeNames);
  }, [myPos, peers]);

  // 4. Movimentação via teclado (WASD / Setas)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (['INPUT', 'SELECT'].includes(document.activeElement.tagName)) return;
      const step = 18;
      let { x, y } = myPosRef.current;

      if (e.key === 'ArrowUp' || e.key === 'w') y = Math.max(20, y - step);
      else if (e.key === 'ArrowDown' || e.key === 's') y = Math.min(480, y + step);
      else if (e.key === 'ArrowLeft' || e.key === 'a') x = Math.max(20, x - step);
      else if (e.key === 'ArrowRight' || e.key === 'd') x = Math.min(740, x + step);
      else return;

      setMyPos({ x, y });
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ event: 'move', x, y }));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const toggleMic = async () => {
    if (!lkRoomRef.current) return;
    const nextMuted = !micMuted;
    await lkRoomRef.current.localParticipant.setMicrophoneEnabled(!nextMuted);
    setMicMuted(nextMuted);
  };

  const saveDeskCustomization = async (e) => {
    e.preventDefault();
    const res = await api.patch(`/rooms/${room.slug}/my-desk/`, {
      theme,
      desk_color: deskColor,
      status_note: statusNote,
      pos_x: myPos.x,
      pos_y: myPos.y,
    });
    setDesks((prev) => [...prev.filter((d) => d.id !== res.data.id), res.data]);
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ event: 'desk_updated', desk: res.data }));
    }
  };

  return (
    <div style={{ padding: 20, maxWidth: 1120, margin: '0 auto' }}>
      {/* Barra Superior */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <h2 style={{ margin: 0 }}>🏢 {room.name}</h2>
          <small style={{ color: '#94a3b8' }}>
            Convite: <code>{room.invite_code}</code> • {voiceStatus}
          </small>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={toggleMic} style={{ padding: '8px 14px', borderRadius: 6, border: 'none', background: micMuted ? '#dc2626' : '#16a34a', color: '#fff', cursor: 'pointer' }}>
            {micMuted ? '🔇 Microfone Mudo' : '🎙️ Microfone Ativo'}
          </button>
          <button onClick={onLeave} style={{ padding: '8px 14px', borderRadius: 6, border: '1px solid #475569', background: 'transparent', color: '#fff', cursor: 'pointer' }}>
            Sair da Sala
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '800px 1fr', gap: 20 }}>
        {/* Arena 2D do Escritório */}
        <div
          style={{
            position: 'relative',
            width: 800,
            height: 520,
            backgroundColor: '#1e293b',
            backgroundImage: 'radial-gradient(#334155 1px, transparent 1px)',
            backgroundSize: '20px 20px',
            borderRadius: 12,
            border: '2px solid #334155',
            overflow: 'hidden',
          }}
        >
          {/* Mesas Personalizadas */}
          {desks.map((desk) => (
            <div
              key={desk.id}
              style={{
                position: 'absolute',
                left: desk.pos_x - 35,
                top: desk.pos_y - 25,
                width: 90,
                height: 60,
                background: desk.desk_color,
                opacity: 0.35,
                borderRadius: 8,
                border: `2px solid ${desk.desk_color}`,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 11,
                pointerEvents: 'none',
              }}
            >
              <span>{THEME_ICONS[desk.theme] || '💻'}</span>
              <strong>{desk.owner_username}</strong>
            </div>
          ))}

          {/* Raio de Proximidade do Usuário Atual */}
          <div
            style={{
              position: 'absolute',
              left: myPos.x - PROXIMITY_RADIUS + 16,
              top: myPos.y - PROXIMITY_RADIUS + 16,
              width: PROXIMITY_RADIUS * 2,
              height: PROXIMITY_RADIUS * 2,
              borderRadius: '50%',
              border: '1px dashed rgba(56, 189, 248, 0.45)',
              background: 'rgba(56, 189, 248, 0.05)',
              pointerEvents: 'none',
            }}
          />

          {/* Meu Avatar */}
          <div style={{ ...avatarStyle, left: myPos.x, top: myPos.y, background: '#38bdf8', color: '#0f172a' }}>
            <span style={nameTag}>{username} (Você)</span>
            🧑
          </div>

          {/* Outros Usuários */}
          {Object.entries(peers).map(([id, peer]) => (
            <div key={id} style={{ ...avatarStyle, left: peer.x, top: peer.y, background: '#f59e0b', color: '#0f172a' }}>
              <span style={nameTag}>{peer.username}</span>
              👤
            </div>
          ))}
        </div>

        {/* Painel Lateral: Personalizar Mesa + Proximidade */}
        <div style={{ background: '#1e293b', padding: 16, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <h4 style={{ margin: '0 0 8px 0' }}>🔊 Conversando Agora</h4>
            {nearbyUsers.length > 0 ? (
              <ul style={{ margin: 0, paddingLeft: 18, color: '#4ade80' }}>
                {nearbyUsers.map((u) => <li key={u}>{u}</li>)}
              </ul>
            ) : (
              <p style={{ margin: 0, fontSize: 13, color: '#94a3b8' }}>
                Use <b>WASD</b> ou as <b>setas</b> para se aproximar de alguém.
              </p>
            )}
          </div>

          <hr style={{ borderColor: '#334155', width: '100%' }} />

          <form onSubmit={saveDeskCustomization} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h4 style={{ margin: 0 }}>🪑 Personalizar Minha Mesa</h4>
            <small style={{ color: '#94a3b8' }}>Move sua mesa para sua posição atual no mapa.</small>

            <label style={{ fontSize: 12 }}>Tema do Setup</label>
            <select value={theme} onChange={(e) => setTheme(e.target.value)} style={inputStyle}>
              <option value="dev">💻 Setup Dev Dual-Monitor</option>
              <option value="minimal">🪵 Minimalista Madeira</option>
              <option value="gamer">🎮 RGB Neon</option>
              <option value="plant">🪴 Biofílico com Plantas</option>
            </select>

            <label style={{ fontSize: 12 }}>Cor da Mesa</label>
            <input type="color" value={deskColor} onChange={(e) => setDeskColor(e.target.value)} style={{ width: '100%', height: 36, border: 'none', background: 'none' }} />

            <label style={{ fontSize: 12 }}>Recado na Mesa</label>
            <input value={statusNote} onChange={(e) => setStatusNote(e.target.value)} style={inputStyle} maxLength={80} />

            <button type="submit" style={{ padding: '10px', borderRadius: 6, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 600, cursor: 'pointer' }}>
              Salvar Posição e Estilo
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

const avatarStyle = {
  position: 'absolute',
  width: 32,
  height: 32,
  borderRadius: '50%',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontWeight: 'bold',
  transition: 'left 0.08s linear, top 0.08s linear',
  boxShadow: '0 4px 10px rgba(0,0,0,0.4)',
};

const nameTag = {
  position: 'absolute',
  top: -20,
  whiteSpace: 'nowrap',
  fontSize: 11,
  background: 'rgba(15, 23, 42, 0.85)',
  color: '#f8fafc',
  padding: '2px 6px',
  borderRadius: 4,
};

const inputStyle = { padding: '8px 10px', borderRadius: 6, border: '1px solid #334155', background: '#0f172a', color: '#fff' };
