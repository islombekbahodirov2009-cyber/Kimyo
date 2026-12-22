"use strict";

/* ============================================================
   O‘KJ — js/adventure-data.js
   «Kimyoviy Sarguzasht»: moddalar bazasi, suv zichligi jadvali,
   tajribaxonalar konfiguratsiyasi va deterministik tekshiruvlar
   ============================================================ */

window.OKJAdventureData = (function () {
  const SUBSTANCES = {
    NaCl: {
      id: "NaCl",
      name: "Natriy xlorid",
      formula: "NaCl",
      molarMass: 58.44, // g/mol
      colorHex: 0xf4f7f5,
      liquidColorHex: 0xd9f2f7
    },
    AgNO3: {
      id: "AgNO3",
      name: "Kumush nitrat",
      formula: "AgNO₃",
      molarMass: 169.87, // g/mol
      colorHex: 0xe8eef2,
      liquidColorHex: 0xe2ecee
    },
    KBr: {
      id: "KBr",
      name: "Kaliy bromid",
      formula: "KBr",
      molarMass: 119.0, // g/mol
      colorHex: 0xf0f2f5,
      liquidColorHex: 0xdcebf2
    },
    NaNO3: {
      id: "NaNO3",
      name: "Natriy nitrat",
      formula: "NaNO₃",
      molarMass: 85.0, // g/mol
      colorHex: 0xf2f4f7,
      liquidColorHex: 0xdfeef5
    }
  };

  // Harorat (°C) -> Suv zichligi (g/ml)
  const WATER_DENSITY_BY_TEMP = [
    { tempC: 4, density: 1.0 },
    { tempC: 15, density: 0.999 },
    { tempC: 25, density: 0.997 },
    { tempC: 30, density: 0.996 }
  ];

  const ROOMS = [
    {
      id: "room_1_nacl",
      order: 1,
      title: "1-Tajribaxona: NaCl eritmasini tayyorlash",
      nextRoomId: "room_2",
      ready: true,
      roomTempC: 25,
      waterVolumeMl: 100,
      targetMolarity: 0.5,
      solutionDensityGPerMl: 1.17,
      targetSubstanceId: "NaCl",
      expectedMassG: 2.554,
      massToleranceG: 0.002,
      dissolveAnimDurationSec: 2.0,
      postDissolveWaitSec: 10,
      taskText:
        "0,5 M li NaCl eritmasini (zichlik = 1,17 g/ml) tayyorlang. Sizda 100 ml suv bor. Massani verguldan keyingi uchta raqamini inobatga oling.",
      shelfSubstanceIds: ["NaCl", "AgNO3", "KBr", "NaNO3"]
    },
    {
      id: "room_2",
      order: 2,
      title: "2-Tajribaxona",
      nextRoomId: "room_3",
      ready: false,
      unavailableMessage: "Ikkinchi tajribaxona tayyor emas."
    }
  ];

  function getWaterDensity(tempC) {
    const found = WATER_DENSITY_BY_TEMP.find((item) => item.tempC === Number(tempC));
    return found ? found.density : 0.997;
  }

  function getRoomById(roomId) {
    return ROOMS.find((r) => r.id === roomId) || ROOMS[0];
  }

  function getSubstance(id) {
    return SUBSTANCES[id] || null;
  }

  /**
   * 1-tajribaxona uchun deterministik tekshiruv:
   * - Qo'lda modda bormi?
   * - Modda tortilganmi va massasi bormi?
   * - Modda NaClmi?
   * - Massasi 2,554 g ga mos keladimi?
   * - Suv idishi yonidami?
   */
  function evaluateRoom1Preparation({ heldItem, atWaterStation, roomConfig }) {
    const cfg = roomConfig || getRoomById("room_1_nacl");

    if (!atWaterStation) {
      return {
        ok: false,
        reason: "not_at_water",
        message: "100 ml suv solingan idishga yaqinlashib, eritish amalini bajaring."
      };
    }

    if (!heldItem) {
      return {
        ok: false,
        reason: "no_item",
        message: "Xato modda va/yoki miqdor tanlagansiz."
      };
    }

    const isRightSubstance = heldItem.substanceId === cfg.targetSubstanceId;
    const hasWeighedMass = typeof heldItem.weighedMassG === "number" && Number.isFinite(heldItem.weighedMassG);
    const diff = hasWeighedMass ? Math.abs(heldItem.weighedMassG - cfg.expectedMassG) : Infinity;
    const isRightMass = hasWeighedMass && diff <= cfg.massToleranceG;

    if (!isRightSubstance || !isRightMass) {
      return {
        ok: false,
        reason: "wrong_substance_or_mass",
        message: "Xato modda va/yoki miqdor tanlagansiz."
      };
    }

    return {
      ok: true,
      reason: "valid",
      message: "NaCl eritmasi tayyorlanmoqda..."
    };
  }

  return {
    SUBSTANCES,
    WATER_DENSITY_BY_TEMP,
    ROOMS,
    getWaterDensity,
    getRoomById,
    getSubstance,
    evaluateRoom1Preparation
  };
})();
