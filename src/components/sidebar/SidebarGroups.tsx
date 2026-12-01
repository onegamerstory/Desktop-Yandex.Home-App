import React from 'react';
import { LayoutGrid } from 'lucide-react';
import { useDashboardContext } from '../../contexts/DashboardContext';
import { useHomeData } from '../../hooks/useHomeData';
import { SidebarSection, SidebarIcon, SIDEBAR_COLORS } from './SidebarSection';

interface SidebarGroupsProps {
    collapsed: boolean;
    onToggle: () => void;
}

export const SidebarGroups: React.FC<SidebarGroupsProps> = ({ collapsed, onToggle }) => {
    const ctx = useDashboardContext();

    const { groupsForHome } = useHomeData();

    if (groupsForHome.length === 0) return null;

    return (
        <SidebarSection title="Группы устройств" collapsed={collapsed} onToggle={onToggle}>
            {groupsForHome.map(group => (
                <button
                    key={group.id}
                    type="button"
                    className={`sidebar-item sidebar-item-main ${ctx.activeSidebarView === 'group' && ctx.activeGroupId === group.id ? 'active' : ''}`}
                    onClick={() => ctx.onSelectGroup(group.id)}
                >
                    <SidebarIcon color={SIDEBAR_COLORS.group}><LayoutGrid /></SidebarIcon>
                    <span className="sidebar-item-label">{group.name}</span>
                    <span className="sidebar-item-badge">{group.devices.length}</span>
                </button>
            ))}
        </SidebarSection>
    );
};
