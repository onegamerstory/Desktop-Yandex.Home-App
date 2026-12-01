import React from 'react';
import { DoorClosed } from 'lucide-react';
import { useDashboardContext } from '../../contexts/DashboardContext';
import { useHomeData } from '../../hooks/useHomeData';
import { SidebarSection, SidebarIcon, SIDEBAR_COLORS } from './SidebarSection';

interface SidebarRoomsProps {
    collapsed: boolean;
    onToggle: () => void;
}

export const SidebarRooms: React.FC<SidebarRoomsProps> = ({ collapsed, onToggle }) => {
    const ctx = useDashboardContext();

    const { roomsForHome } = useHomeData();

    if (roomsForHome.length === 0) return null;

    const roomDeviceCount = (roomId: string) => {
        return ctx.data.devices.filter(d => d.room === roomId).length;
    };

    return (
        <SidebarSection title="Комнаты" collapsed={collapsed} onToggle={onToggle}>
            {roomsForHome.map(room => (
                <button
                    key={room.id}
                    type="button"
                    className={`sidebar-item sidebar-item-main ${ctx.activeSidebarView === 'room' && ctx.activeRoomId === room.id ? 'active' : ''}`}
                    onClick={() => ctx.onSelectRoom(room.id)}
                >
                    <SidebarIcon color={SIDEBAR_COLORS.room}><DoorClosed /></SidebarIcon>
                    <span className="sidebar-item-label">{room.name}</span>
                    <span className="sidebar-item-badge">{roomDeviceCount(room.id)}</span>
                </button>
            ))}
        </SidebarSection>
    );
};
