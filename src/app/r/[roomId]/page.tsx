import { notFound } from "next/navigation";
import { getRoom, isRoomOpen } from "@/lib/rooms";
import { Landing } from "@/components/Landing";
import { ClosedScreen } from "@/components/ClosedScreen";

export const dynamic = "force-dynamic";

export default async function RoomGatePage({ params }: { params: { roomId: string } }) {
  const room = await getRoom(params.roomId);
  if (!room) notFound();
  const status = isRoomOpen(room);
  if (!status.open) {
    return <ClosedScreen roomName={room.name} status={status} />;
  }
  return <Landing roomId={room.id} roomName={room.name} />;
}
