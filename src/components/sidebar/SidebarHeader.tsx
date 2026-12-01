import React, { useState, useRef, useEffect } from 'react';
import { Check, ChevronsUpDown, Home } from 'lucide-react';
import { pluralize } from '../../utils/dataUtils';
import { useHomeData } from '../../hooks/useHomeData';
import { useDashboardContext } from '../../contexts/DashboardContext';

export const SidebarHeader: React.FC = () => {
    const ctx = useDashboardContext();
    const [houseDropdownOpen, setHouseDropdownOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    const { homeName, hasMultipleHomes, roomsForHome } = useHomeData();

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
                setHouseDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const deviceCount = roomsForHome.reduce((sum, room) => sum + room.devices.length, 0);
    const subtitle = [
        hasMultipleHomes ? pluralize(ctx.households.length, ['дом', 'дома', 'домов']) : null,
        pluralize(deviceCount, ['устройство', 'устройства', 'устройств']),
    ].filter(Boolean).join(' · ');

    return (
        <div className="sidebar-header" ref={dropdownRef}>
            <button
                type="button"
                className="house-selector"
                onClick={() => hasMultipleHomes && setHouseDropdownOpen(!houseDropdownOpen)}
                aria-haspopup={hasMultipleHomes ? 'listbox' : undefined}
                aria-expanded={hasMultipleHomes ? houseDropdownOpen : undefined}
            >
                <span className="house-avatar"><Home /></span>
                <span className="house-selector-text">
                    <span className="house-selector-name">{homeName}</span>
                    <span className="house-selector-sub">{subtitle}</span>
                </span>
                {hasMultipleHomes && <ChevronsUpDown className="house-selector-chevron" />}
            </button>
            {houseDropdownOpen && (
                <div className="house-selector-dropdown" role="listbox">
                    {ctx.households.map(h => (
                        <button
                            key={h.id}
                            type="button"
                            role="option"
                            aria-selected={h.id === ctx.activeHouseholdId}
                            className={`house-option ${h.id === ctx.activeHouseholdId ? 'active' : ''}`}
                            onClick={() => {
                                if (h.id !== ctx.activeHouseholdId) ctx.onSwitchHousehold(h.id);
                                setHouseDropdownOpen(false);
                            }}
                        >
                            {h.name}
                            {h.id === ctx.activeHouseholdId && <Check />}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};
