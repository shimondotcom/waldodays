import { MapPin, Calendar } from "lucide-react";
import { cn } from "@/lib/utils";

const tabs = [
  { id: 'location', label: 'Journal', icon: MapPin },
  { id: 'residency', label: 'Calendar', icon: Calendar },
];

// Segmented control at the top of the Location page. The profile link lives
// in the app sidebar / mobile header, so it is not repeated here.
export default function LocationTabs({ activeTab, onTabChange }) {
  return (
    <div className="flex justify-center mb-2">
      <div role="tablist" className="inline-flex w-full sm:w-auto items-center gap-1 p-1 rounded-full bg-gray-100 border border-gray-200/70">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={active}
              onClick={() => onTabChange(tab.id)}
              className={cn(
                "flex flex-1 sm:flex-none items-center justify-center gap-2 px-5 py-2 rounded-full text-sm font-medium transition-all",
                active ? "bg-surface text-ink shadow-sm" : "text-gray-500 hover:text-ink"
              )}
            >
              <tab.icon className={cn("w-4 h-4", active && "text-brand")} />
              {tab.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
