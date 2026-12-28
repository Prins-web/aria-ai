import { AccessToken, RoomAgentDispatch, RoomConfiguration } from 'livekit-server-sdk';

export const dynamic = 'force-dynamic';

// Runs on the server, so API keys never reach the browser
export async function POST() {
  const token = new AccessToken(process.env.LIVEKIT_API_KEY, process.env.LIVEKIT_API_SECRET, {
    identity: `caller-${crypto.randomUUID()}`,
    ttl: '10m',
  });
  token.addGrant({ roomJoin: true, room: `call-${crypto.randomUUID()}` });
  token.roomConfig = new RoomConfiguration({
    agents: [new RoomAgentDispatch({ agentName: 'aria' })],
  });
  return Response.json({ url: process.env.LIVEKIT_URL, token: await token.toJwt() });
}
