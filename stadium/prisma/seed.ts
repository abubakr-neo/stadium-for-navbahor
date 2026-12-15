import "dotenv/config";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { getDb } from "../src/lib/db";
import {
  TRIBUNE_BLUEPRINTS,
  generateSectorGeometry,
} from "../src/lib/stadium-geometry";

async function seed() {
  const db = await getDb();

  const existingTribunes = await db.tribune.count();
  if (existingTribunes > 0) {
    console.log("Database already seeded. Skipping duplicate seed.");
    await db.$disconnect();
    return;
  }

  console.log("Seeding Navbahor 3D Stadium database...");

  // 1. Users
  const adminHash = await bcrypt.hash("NavbahorAdmin2026!", 10);
  const fanHash = await bcrypt.hash("NavbahorFan2026!", 10);

  const admin = await db.user.create({
    data: {
      email: "admin@navbahor.uz",
      name: "Markaziy Stadium Administrator",
      phone: "+998 69 227 00 01",
      passwordHash: adminHash,
      role: "ADMIN",
    },
  });

  const fan = await db.user.create({
    data: {
      email: "fan@navbahor.uz",
      name: "Azizbek Karimov",
      phone: "+998 90 555 19 78",
      passwordHash: fanHash,
      role: "USER",
    },
  });

  // 2. Tribunes, Sectors, Rows, Seats
  const createdSectorIdsByCode = new Map<string, string>();
  const allSeatRecords: Array<{ id: string; sectorCode: string; rowNumber: number; seatNumber: number; basePrice: number }> = [];

  for (const tribuneBp of TRIBUNE_BLUEPRINTS) {
    const tribune = await db.tribune.create({
      data: {
        code: tribuneBp.code,
        name: tribuneBp.name,
        description: tribuneBp.description,
        hasRoof: tribuneBp.hasRoof,
        color: tribuneBp.color,
        cameraPosX: tribuneBp.cameraPos[0],
        cameraPosY: tribuneBp.cameraPos[1],
        cameraPosZ: tribuneBp.cameraPos[2],
        cameraTargetX: tribuneBp.cameraTarget[0],
        cameraTargetY: tribuneBp.cameraTarget[1],
        cameraTargetZ: tribuneBp.cameraTarget[2],
      },
    });

    for (const sectorBp of tribuneBp.sectors) {
      const layout = generateSectorGeometry(tribuneBp.code, sectorBp);

      const sector = await db.sector.create({
        data: {
          code: sectorBp.code,
          name: sectorBp.name,
          tribuneId: tribune.id,
          tier: sectorBp.tier,
          basePrice: sectorBp.basePrice,
          isActive: true,
          sortOrder: sectorBp.sortOrder,
          startAngle: sectorBp.startParam,
          endAngle: sectorBp.endParam,
          cameraPosX: layout.cameraPos[0],
          cameraPosY: layout.cameraPos[1],
          cameraPosZ: layout.cameraPos[2],
          cameraTargetX: layout.cameraTarget[0],
          cameraTargetY: layout.cameraTarget[1],
          cameraTargetZ: layout.cameraTarget[2],
        },
      });

      createdSectorIdsByCode.set(sector.code, sector.id);

      for (const rowCoord of layout.rows) {
        const row = await db.row.create({
          data: {
            sectorId: sector.id,
            rowNumber: rowCoord.rowNumber,
            label: rowCoord.label,
            elevationY: rowCoord.elevationY,
            radiusOffset: rowCoord.radiusOffset,
            cameraPosX: rowCoord.cameraPos[0],
            cameraPosY: rowCoord.cameraPos[1],
            cameraPosZ: rowCoord.cameraPos[2],
            cameraTargetX: rowCoord.cameraTarget[0],
            cameraTargetY: rowCoord.cameraTarget[1],
            cameraTargetZ: rowCoord.cameraTarget[2],
          },
        });

        // Mark a few back-corner seats as UNAVAILABLE (camera/barrier restricted prototype example)
        const seatInputs = rowCoord.seats.map((seatCoord) => {
          const isRestricted =
            (sectorBp.code === "W-PREM-1" || sectorBp.code === "W-PREM-4") &&
            rowCoord.rowNumber === 10 &&
            seatCoord.seatNumber >= 16;

          return {
            sectorId: sector.id,
            rowId: row.id,
            seatNumber: seatCoord.seatNumber,
            label: `${sectorBp.code} R${rowCoord.rowNumber} S${seatCoord.seatNumber}`,
            posX: seatCoord.posX,
            posY: seatCoord.posY,
            posZ: seatCoord.posZ,
            rotY: seatCoord.rotY,
            status: isRestricted ? ("UNAVAILABLE" as const) : ("AVAILABLE" as const),
          };
        });

        await db.seat.createMany({ data: seatInputs });

        const insertedSeats = await db.seat.findMany({
          where: { rowId: row.id },
          select: { id: true, seatNumber: true, status: true },
        });

        for (const s of insertedSeats) {
          if (s.status === "AVAILABLE") {
            allSeatRecords.push({
              id: s.id,
              sectorCode: sectorBp.code,
              rowNumber: rowCoord.rowNumber,
              seatNumber: s.seatNumber,
              basePrice: sectorBp.basePrice,
            });
          }
        }
      }
    }
  }

  // 3. Upcoming Matches (Clearly labeled as configurable prototype schedule)
  const now = new Date();
  const daysFromNow = (days: number, hour: number, minute = 0) => {
    const d = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
    d.setHours(hour, minute, 0, 0);
    return d;
  };

  const match1 = await db.match.create({
    data: {
      title: "PFC Navbahor vs Pakhtakor Tashkent",
      competition: "Uzbekistan Super League • Matchday 18",
      homeTeam: "PFC Navbahor Namangan",
      awayTeam: "Pakhtakor Tashkent",
      homeLogoColor: "#FACC15",
      awayLogoColor: "#0EA5E9",
      kickoffAt: daysFromNow(4, 19, 30),
      status: "UPCOMING",
      priceMultiplier: 1.2,
      isFeatured: true,
      description:
        "Clash of Uzbekistan Super League title contenders under the floodlights at Navbahor Central Stadium.",
      isPrototypeSchedule: true,
    },
  });

  const match2 = await db.match.create({
    data: {
      title: "PFC Navbahor vs FC Nasaf Qarshi",
      competition: "Uzbekistan Super League • Matchday 20",
      homeTeam: "PFC Navbahor Namangan",
      awayTeam: "FC Nasaf Qarshi",
      homeLogoColor: "#FACC15",
      awayLogoColor: "#EF4444",
      kickoffAt: daysFromNow(11, 18, 45),
      status: "UPCOMING",
      priceMultiplier: 1.1,
      isFeatured: false,
      description:
        "High-intensity evening fixture against Nasaf Qarshi in front of the Lochinlar home end.",
      isPrototypeSchedule: true,
    },
  });

  const match3 = await db.match.create({
    data: {
      title: "PFC Navbahor vs Neftchi Fergana",
      competition: "Fergana Valley Derby • Super League",
      homeTeam: "PFC Navbahor Namangan",
      awayTeam: "Neftchi Fergana",
      homeLogoColor: "#FACC15",
      awayLogoColor: "#22C55E",
      kickoffAt: daysFromNow(18, 20, 0),
      status: "UPCOMING",
      priceMultiplier: 1.3,
      isFeatured: false,
      description:
        "Historic Fergana Valley Derby! Early ticket reservation recommended across West VIP and North Fan stands.",
      isPrototypeSchedule: true,
    },
  });

  const match4 = await db.match.create({
    data: {
      title: "PFC Navbahor vs FC Bunyodkor",
      competition: "Uzbekistan Cup • Quarterfinal",
      homeTeam: "PFC Navbahor Namangan",
      awayTeam: "FC Bunyodkor",
      homeLogoColor: "#FACC15",
      awayLogoColor: "#3B82F6",
      kickoffAt: daysFromNow(25, 19, 0),
      status: "UPCOMING",
      priceMultiplier: 1.0,
      isFeatured: false,
      description:
        "Knockout cup tie at Markaziy Stadium with special family pricing on East Tribune.",
      isPrototypeSchedule: true,
    },
  });

  // 4. Sample Initial Bookings on Match 1 so Red (Booked) & Paid QR Tickets are visible immediately
  const sampleVipSeats = allSeatRecords
    .filter((s) => s.sectorCode === "W-VIP-2" && s.rowNumber === 4 && s.seatNumber >= 7 && s.seatNumber <= 9)
    .slice(0, 3);

  const sampleFanSeats = allSeatRecords
    .filter((s) => s.sectorCode === "N-2" && s.rowNumber === 5 && s.seatNumber >= 5 && s.seatNumber <= 8)
    .slice(0, 4);

  const sampleEastSeats = allSeatRecords
    .filter((s) => s.sectorCode === "E-2" && s.rowNumber === 6 && s.seatNumber >= 6 && s.seatNumber <= 11)
    .slice(0, 6);

  // Fan's confirmed paid booking (with scannable QR tickets on /my-tickets)
  if (sampleVipSeats.length > 0) {
    const unitPrice = Math.round(sampleVipSeats[0].basePrice * match1.priceMultiplier);
    const total = unitPrice * sampleVipSeats.length;
    const booking1 = await db.booking.create({
      data: {
        referenceCode: "NAV-2026-VIP101",
        userId: fan.id,
        matchId: match1.id,
        totalAmount: total,
        paymentProvider: "PAYME",
        paymentStatus: "PAID",
        providerTxId: "PAYME_VERIFIED_SEED_001",
        verifiedByAdminId: admin.id,
        verifiedAt: new Date(),
        verificationNote: "Seeded verified demonstration booking",
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });

    for (const seat of sampleVipSeats) {
      await db.ticket.create({
        data: {
          bookingId: booking1.id,
          matchId: match1.id,
          seatId: seat.id,
          price: unitPrice,
          qrToken: `NAV-QR-${crypto.randomBytes(8).toString("hex").toUpperCase()}`,
          status: "ACTIVE",
          activeLockKey: `${match1.id}:${seat.id}`,
        },
      });
    }
  }

  // Additional booked seats on Match 1 (North & East) + one pending payment booking for Admin verification demo
  if (sampleFanSeats.length > 0) {
    const unitPrice = Math.round(sampleFanSeats[0].basePrice * match1.priceMultiplier);
    const booking2 = await db.booking.create({
      data: {
        referenceCode: "NAV-2026-FAN204",
        userId: admin.id,
        matchId: match1.id,
        totalAmount: unitPrice * sampleFanSeats.length,
        paymentProvider: "CLICK",
        paymentStatus: "PAID",
        providerTxId: "CLICK_VERIFIED_SEED_002",
        verifiedByAdminId: admin.id,
        verifiedAt: new Date(),
        verificationNote: "Seeded Lochinlar fan block",
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });

    for (const seat of sampleFanSeats) {
      await db.ticket.create({
        data: {
          bookingId: booking2.id,
          matchId: match1.id,
          seatId: seat.id,
          price: unitPrice,
          qrToken: `NAV-QR-${crypto.randomBytes(8).toString("hex").toUpperCase()}`,
          status: "ACTIVE",
          activeLockKey: `${match1.id}:${seat.id}`,
        },
      });
    }
  }

  if (sampleEastSeats.length > 0) {
    const unitPrice = Math.round(sampleEastSeats[0].basePrice * match1.priceMultiplier);
    const booking3 = await db.booking.create({
      data: {
        referenceCode: "NAV-2026-PND309",
        userId: fan.id,
        matchId: match1.id,
        totalAmount: unitPrice * sampleEastSeats.length,
        paymentProvider: "CLICK",
        paymentStatus: "PENDING_PAYMENT",
        expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
      },
    });

    for (const seat of sampleEastSeats) {
      await db.ticket.create({
        data: {
          bookingId: booking3.id,
          matchId: match1.id,
          seatId: seat.id,
          price: unitPrice,
          qrToken: `NAV-QR-${crypto.randomBytes(8).toString("hex").toUpperCase()}`,
          status: "RESERVED",
          activeLockKey: `${match1.id}:${seat.id}`,
        },
      });
    }
  }

  // Also seed a few booked seats on Match 2 & Match 3
  const match2Seats = allSeatRecords
    .filter((s) => s.sectorCode === "W-VIP-3" && s.rowNumber === 3 && s.seatNumber >= 5 && s.seatNumber <= 8);
  if (match2Seats.length > 0) {
    const unitPrice = Math.round(match2Seats[0].basePrice * match2.priceMultiplier);
    const b = await db.booking.create({
      data: {
        referenceCode: "NAV-2026-NSF401",
        userId: fan.id,
        matchId: match2.id,
        totalAmount: unitPrice * match2Seats.length,
        paymentProvider: "PAYME",
        paymentStatus: "PAID",
        providerTxId: "PAYME_VERIFIED_SEED_003",
        verifiedByAdminId: admin.id,
        verifiedAt: new Date(),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });
    for (const seat of match2Seats) {
      await db.ticket.create({
        data: {
          bookingId: b.id,
          matchId: match2.id,
          seatId: seat.id,
          price: unitPrice,
          qrToken: `NAV-QR-${crypto.randomBytes(8).toString("hex").toUpperCase()}`,
          status: "ACTIVE",
          activeLockKey: `${match2.id}:${seat.id}`,
        },
      });
    }
  }

  // Suppress unused warning for match3/match4 references
  console.log(
    `Seeded 4 tribunes, ${createdSectorIdsByCode.size} sectors, ${allSeatRecords.length} available seats, 4 matches (${match3.title}, ${match4.title}), and demo bookings.`
  );

  await db.$disconnect();
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
