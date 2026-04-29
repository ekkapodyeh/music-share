import { notFound } from "next/navigation";
import { getRoom } from "@/lib/rooms";
import { Landing } from "@/components/Landing";

export const dynamic = "force-dynamic";

export default async function RoomGatePage({ params }: { params: { roomId: string } }) {
  const room = await getRoom(params.roomId);
  if (!room) notFound();
  return <Landing roomId={room.id} roomName={room.name} />;
}
