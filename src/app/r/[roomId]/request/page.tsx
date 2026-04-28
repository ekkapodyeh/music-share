import { notFound, redirect } from "next/navigation";
import { getRoom, getRoomTokens, isRoomOpen } from "@/lib/rooms";
import { RequestUI } from "@/components/RequestUI";

export const dynamic = "force-dynamic";

export default async function RoomRequestPage({ params }: { params: { roomId: string } }) {
  const room = await getRoom(params.roomId);
  if (!room) notFound();
  const tokens = await getRoomTokens(params.roomId);
  if (!tokens) redirect(`/r/${params.roomId}`);
  const status = isRoomOpen(room);
  if (!status.open) redirect(`/r/${params.roomId}`);
  return <RequestUI roomId={room.id} roomName={room.name} />;
}
