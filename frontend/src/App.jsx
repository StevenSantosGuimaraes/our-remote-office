import React, { useState, useEffect } from 'react';
import api from './api';
import OfficeArena from './OfficeArena';

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('access_token') || '');
  const [username, setUsername] = useState(localStorage.getItem('username') || '');
  const [password, setPassword] = useState('');
  const [isRegister, setIsRegister] = useState(false);

  const [rooms, setRooms] = useState([]);
  const [newRoomName, setNewRoomName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [activeSession, setActiveSession] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (token) fetchRooms();
  }, [token]);

  const handleAuth = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (isRegister) {
        await api.post('/auth/register/', { username, password });
      }
      const res = await api.post('/auth/login/', { username, password });
      localStorage.setItem('access_token', res.data.access);
      localStorage.setItem('username', username);
      setToken(res.data.access);
    } catch (err) {
      setError('Falha na autenticação. Verifique usuário e senha.');
    }
  };

  const fetchRooms = async () => {
    try {
      const res = await api.get('/rooms/');
      setRooms(res.data);
    } catch {
      logout();
    }
  };

  const createRoom = async (e) => {
    e.preventDefault();
    if (!newRoomName.trim()) return;
    const res = await api.post('/rooms/', { name: newRoomName });
    setNewRoomName('');
    enterRoom(res.data.slug);
  };

  const joinInvite = async (e) => {
    e.preventDefault();
    if (!inviteCode.trim()) return;
    try {
      const res = await api.post('/rooms/join-invite/', { invite_code: inviteCode });
      enterRoom(res.data.slug);
    } catch {
      setError('Código de convite inválido.');
    }
  };

  const enterRoom = async (slug) => {
    const res = await api.post(`/rooms/${slug}/voice-token/`);
    setActiveSession({
      jwtToken: token,
      username,
      livekitToken: res.data.livekit_token,
      livekitUrl: res.data.livekit_url,
      room: res.data.room,
    });
  };

  const logout = () => {
    localStorage.clear();
    setToken('');
    setActiveSession(null);
  };

  if (activeSession) {
    return (
      <OfficeArena
        session={activeSession}
        onLeave={() => {
          setActiveSession(null);
          fetchRooms();
        }}
      />
    );
  }

  if (!token) {
    return (
      <div style={{ maxWidth: 380, margin: '80px auto', padding: 24, background: '#1e293b', borderRadius: 12 }}>
        <h2>🏢 Virtual Office</h2>
        <p style={{ color: '#94a3b8', fontSize: 14 }}>
          {isRegister ? 'Crie sua conta para entrar no escritório' : 'Entre com seu usuário Django'}
        </p>
        <form onSubmit={handleAuth} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <input
            placeholder="Usuário"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            style={inputStyle}
            required
          />
          <input
            type="password"
            placeholder="Senha"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={inputStyle}
            required
          />
          {error && <span style={{ color: '#f87171', fontSize: 13 }}>{error}</span>}
          <button type="submit" style={btnPrimary}>
            {isRegister ? 'Cadastrar e Entrar' : 'Entrar'}
          </button>
        </form>
        <button
          onClick={() => setIsRegister(!isRegister)}
          style={{ marginTop: 12, background: 'none', border: 'none', color: '#38bdf8', cursor: 'pointer' }}
        >
          {isRegister ? 'Já tenho conta (Fazer Login)' : 'Não tem conta? Cadastre-se'}
        </button>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 800, margin: '40px auto', padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>👋 Olá, {username}</h2>
        <button onClick={logout} style={btnSecondary}>Sair</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginTop: 20 }}>
        <form onSubmit={createRoom} style={cardStyle}>
          <h3>➕ Criar Nova Sala</h3>
          <input
            placeholder="Nome do Escritório (ex: Time Backend)"
            value={newRoomName}
            onChange={(e) => setNewRoomName(e.target.value)}
            style={inputStyle}
          />
          <button type="submit" style={{ ...btnPrimary, marginTop: 10 }}>Criar Sala</button>
        </form>

        <form onSubmit={joinInvite} style={cardStyle}>
          <h3>🎟️ Entrar via Convite</h3>
          <input
            placeholder="Cole o UUID do convite..."
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value)}
            style={inputStyle}
          />
          <button type="submit" style={{ ...btnPrimary, marginTop: 10 }}>Aceitar Convite</button>
        </form>
      </div>

      {error && <p style={{ color: '#f87171' }}>{error}</p>}

      <h3 style={{ marginTop: 32 }}>Salas Disponíveis</h3>
      <div style={{ display: 'grid', gap: 12 }}>
        {rooms.map((room) => (
          <div key={room.id} style={{ ...cardStyle, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <strong>{room.name}</strong>
              <div style={{ fontSize: 12, color: '#94a3b8' }}>
                Código de convite: <code>{room.invite_code}</code>
              </div>
            </div>
            <button onClick={() => enterRoom(room.slug)} style={btnPrimary}>Entrar na Sala</button>
          </div>
        ))}
      </div>
    </div>
  );
}

const inputStyle = { padding: '10px 12px', borderRadius: 6, border: '1px solid #334155', background: '#0f172a', color: '#fff', width: '100%', boxSizing: 'border-box' };
const btnPrimary = { padding: '10px 16px', borderRadius: 6, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 600, cursor: 'pointer' };
const btnSecondary = { padding: '8px 14px', borderRadius: 6, border: '1px solid #475569', background: 'transparent', color: '#cbd5e1', cursor: 'pointer' };
const cardStyle = { background: '#1e293b', padding: 20, borderRadius: 10 };
