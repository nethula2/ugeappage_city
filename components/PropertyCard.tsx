"use client";
import { Home, Building2 } from "lucide-react";
import type { PropertyState, Tile } from "../shared/types";
import { districts } from "../shared/city.js";

const DISTRICT_COLORS = [
  "#7D5A50",
  "#4A6B8A",
  "#8C4A5E",
  "#B57B45",
  "#A63A3A",
  "#abeb17",
  "#2E7D4F",
  "#5B6275"
];

const TIER_LABELS = [
  "Base rent",
  "1 House",
  "2 Houses",
  "3 Houses",
  "4 Houses",
  "Hotel"
];

export default function PropertyCard({
  tile,
  prop,
  ownerName,
  ownerColor
}: {
  tile: Tile;
  prop?: PropertyState;
  ownerName: string;
  ownerColor?: string;
}) {
  const districtColor = DISTRICT_COLORS[districts.indexOf(tile.district)] || "#abeb17";
  const activeLevel =
    prop?.ownerId && !prop.mortgaged ? Math.min(5, prop.buildingLevel) : -1;
  const hotelCount =
    prop?.ownerId && !prop.mortgaged && prop.buildingLevel >= 5
      ? prop.buildingLevel - 4
      : 0;

  if (tile.type !== "property") {
    const badge =
      tile.type === "bonus"
        ? tile.id === 0
          ? "Collect Rs. 2,000 on passing"
          : "Rest stop"
        : tile.type === "tax"
          ? `−Rs. ${tile.price.toLocaleString()}`
          : tile.type === "penalty"
            ? "Jail release fee · Rs. 500"
            : tile.type === "transport"
              ? "Advance +1 space"
              : "Draw Event Card";

    return (
      <div className="relative overflow-hidden rounded-[8px] border border-[#1F1F1F] bg-[#0d0c0c] p-4 text-center">
        <div
          className="mx-auto mb-3 h-0.5 w-14"
          style={{ background: districtColor }}
        />
        <h3 className="font-display text-lg font-semibold tracking-tight text-[#F5F5F5]">
          {tile.name}
        </h3>
        <p className="mt-1 text-[10px] uppercase tracking-[0.18em] text-[#8A8A8A]">
          {tile.district} · {tile.type}
        </p>
        <div className="mt-3 inline-block rounded-[6px] bg-[#121212] border border-[#1F1F1F] px-3 py-1.5 font-mono tabular-nums text-xs font-semibold text-[#abeb17]">
          {badge}
        </div>
      </div>
    );
  }

  const cardStyle = prop?.ownerId && ownerColor
    ? {
        backgroundColor: prop.mortgaged ? "#121212" : `${ownerColor}24`,
        borderColor: prop.mortgaged ? "#2A2A2A" : `${ownerColor}70`
      }
    : undefined;

  return (
    <div
      className="relative overflow-hidden rounded-[8px] border border-[#1F1F1F] bg-[#0d0c0c] p-4 transition-colors duration-150"
      style={cardStyle}
    >
      {/* Slim district color strip */}
      <div
        className="absolute inset-x-0 top-0 h-1"
        style={{ background: ownerColor || districtColor }}
      />

      <div className="pt-1 text-center">
        <h3 className="font-display text-xl font-semibold tracking-tight text-[#F5F5F5]">
          {tile.name}
        </h3>
        <div className="mt-1 flex items-center justify-center gap-2 text-[11px]">
          <span className="uppercase tracking-[0.12em] text-[#8A8A8A]">
            {tile.district}
          </span>
          <span className="text-[#555555]">·</span>
          <span
            className="font-medium"
            style={{ color: prop?.mortgaged ? "#B3261E" : ownerColor || "#8A8A8A" }}
          >
            {prop?.mortgaged ? "Mortgaged" : ownerName}
          </span>
        </div>
      </div>

      {/* Rent table */}
      <div className="mt-4 space-y-1 text-xs">
        <div className="flex justify-between text-[10px] uppercase tracking-[0.16em] text-[#555555] pb-1 border-b border-[#1F1F1F]">
          <span>Tier</span>
          <span>Rent</span>
        </div>
        {tile.rentLevels.map((amount, idx) => {
          const isCurrent = activeLevel === idx;
          return (
            <div
              key={idx}
              className={`flex items-center justify-between rounded-[4px] px-2 py-1.5 ${
                isCurrent
                  ? "bg-[#abeb17]/10 text-[#abeb17] font-semibold"
                  : "text-[#8A8A8A]"
              }`}
            >
              <span>
                {idx === 5 && hotelCount > 1
                  ? `${hotelCount} Hotels`
                  : TIER_LABELS[idx]}
              </span>
              <span
                className={`font-mono tabular-nums font-semibold ${
                  isCurrent ? "text-[#abeb17]" : "text-[#F5F5F5]"
                }`}
              >
                Rs.{" "}
                {(idx === 5 && hotelCount > 1
                  ? amount + (hotelCount - 1) * tile.price
                  : amount
                ).toLocaleString()}
              </span>
            </div>
          );
        })}
      </div>

      <div className="my-3 h-px bg-[#1F1F1F]" />

      {/* Bottom 3-column valuation */}
      <div className="grid grid-cols-3 text-center text-xs">
        <div>
          <div className="text-[10px] uppercase tracking-[0.12em] text-[#8A8A8A]">
            Deed Price
          </div>
          <div className="mt-1 font-mono tabular-nums text-xs font-semibold text-[#abeb17]">
            Rs. {tile.price.toLocaleString()}
          </div>
        </div>
        <div>
          <div className="flex items-center justify-center gap-1 text-[10px] uppercase tracking-[0.12em] text-[#8A8A8A]">
            <Home className="h-3 w-3" strokeWidth={1.75} />
            House
          </div>
          <div className="mt-1 font-mono tabular-nums text-xs font-semibold text-[#F5F5F5]">
            Rs. {tile.upgradeCost.toLocaleString()}
          </div>
        </div>
        <div>
          <div className="flex items-center justify-center gap-1 text-[10px] uppercase tracking-[0.12em] text-[#8A8A8A]">
            <Building2 className="h-3 w-3" strokeWidth={1.75} />
            Hotel
          </div>
          <div className="mt-1 font-mono tabular-nums text-xs font-semibold text-[#F5F5F5]">
            Rs. {tile.upgradeCost.toLocaleString()}
          </div>
        </div>
      </div>
    </div>
  );
}
