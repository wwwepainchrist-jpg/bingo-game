import { useState, useEffect, useMemo, useRef } from "react";
import useHouseHistory, { historyDate } from "./useHouseHistory";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  getLocalGames,
  getLocalSetting,
  saveLocalSetting,
  getLocalPackage,
  saveLocalPackage,
} from "../offline/offlineService";
const ethiopiaDateFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "Africa/Addis_Ababa",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export default function HouseDashboard() {
  const { id } = useParams(); 
  const navigate = useNavigate();
 
  // Identifier passed in the URL (e.g., house id or username)
  console.log("House Dashboard ID:", id);
  
  // State handles for inline cashier creation
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [showFinance, setShowFinance] = useState(false);
const [visibleSummaryDays, setVisibleSummaryDays] = useState(5);
  const [commission, setCommission] = useState(15);
  console.log("CURRENT FORM:", username, password, phone);

  // Show More state for detailed game logs
  const [visibleGameLogsCount, setVisibleGameLogsCount] = useState(5);

  // Selected period tab state ('daily' | 'weekly' | 'monthly' | 'yearly')
  const [selectedPeriod, setSelectedPeriod] = useState("daily");
const [selectedPreviousDay, setSelectedPreviousDay] = useState(null);
const [selectedPreviousDayGames, setSelectedPreviousDayGames] = useState([]);
const [loadingPreviousDayGames, setLoadingPreviousDayGames] = useState(false);
const [visiblePreviousDayLogs, setVisiblePreviousDayLogs] = useState(5);
const [previousDayHasMore, setPreviousDayHasMore] = useState(false);
const [previousDayError, setPreviousDayError] = useState("");

const previousRequest = useRef(0);
const previousOffset = useRef(0);
  // Reactive state holders connected to backend / database
  const history = useHouseHistory(
  id,
  "https://bingo-backend-ccn6.onrender.com/api"
);

const houseGames = history.games;
  const [cashiers, setCashiers] = useState([]);
  const [currentHouseUser, setCurrentHouseUser] = useState({ username: id, id: id, name: id });
  const [packageInfo, setPackageInfo] = useState({ totalAmount: 0, remainingAmount: 0 });
  const [editingCashierId, setEditingCashierId] = useState(null);
 
  // Periodic stats state fetched directly from the backend API
  const [periodicStats, setPeriodicStats] = useState({
    daily: { cards: 0, commission: 0, games: 0 },
    weekly: { cards: 0, commission: 0, games: 0 },
    monthly: { cards: 0, commission: 0, games: 0 },
    yearly: { cards: 0, commission: 0, games: 0 },
  });
  
  // Tier package counts managed by Super Admin
  const [tierPackages, setTierPackages] = useState({
    silver: 0,
    gold: 0,
    diamond: 0,
  });

 // Load and synchronize data dynamically from PostgreSQL Backend API
const refreshDashboardData = async () => {
  try {

    // ============================================================
    // 1. FETCH HOUSE PROFILE
    // ONLINE ONLY
    // If offline, continue to the other offline-capable sections
    // ============================================================

    try {
      const houseRes = await fetch(
        `https://bingo-backend-ccn6.onrender.com/api/houses/${id}`
      );

      if (houseRes.ok) {
        const houseData = await houseRes.json();
        setCurrentHouseUser(houseData);
        setPackageInfo({
  totalAmount: Number(houseData.total_package ?? 0),
  remainingAmount: Number(houseData.remaining_package ?? 0),
});
      }
    } catch (houseError) {
      console.warn(
        "📴 HOUSE PROFILE UNAVAILABLE - CONTINUING OFFLINE:",
        houseError
      );
    }

    // ============================================================
    // 2. FETCH CASHIERS
    // ============================================================

    try {
      const cashiersRes = await fetch(
        `https://bingo-backend-ccn6.onrender.com/api/cashiers/${id}`
      );

      if (cashiersRes.ok) {
        const cashiersData = await cashiersRes.json();

        if (Array.isArray(cashiersData)) {
          setCashiers(cashiersData);
        }
      }
    } catch (cashiersError) {
      console.warn(
        "📴 CASHIERS UNAVAILABLE - CONTINUING OFFLINE:",
        cashiersError
      );
    }

    // ============================================================
    // 3. KEEP YOUR EXISTING GAMES SECTION HERE
    // ============================================================
    // ============================================================
    // 3. FETCH GAMES
    // ONLINE → SERVER
    // OFFLINE → INDEXEDDB
    // ============================================================

void history.refresh();

   // ============================================================
// 4. FETCH HOUSE PACKAGE
// ONLINE → SERVER
// OFFLINE → INDEXEDDB
// ============================================================

try {
  const packageRes = await fetch(
  `https://bingo-backend-ccn6.onrender.com/api/houses/${id}`
);

  if (packageRes.ok) {
    const pkgData = await packageRes.json();

    console.log(
      "☁️ PACKAGE LOADED FROM SERVER:",
      pkgData
    );

    const packageData = {
      house_id: String(id),

      totalAmount: Number(
        pkgData.total_package ??
        pkgData.totalAmount ??
        0
      ),

      remainingAmount: Number(
        pkgData.remaining_package ??
        pkgData.remainingAmount ??
        0
      ),

      total_package: Number(
        pkgData.total_package ??
        pkgData.totalAmount ??
        0
      ),

      remaining_package: Number(
        pkgData.remaining_package ??
        pkgData.remainingAmount ??
        0
      ),

      updated_at: new Date().toISOString(),

      synced: true,
      offline_created: false,
    };

    setPackageInfo({
      totalAmount: packageData.totalAmount,
      remainingAmount: packageData.remainingAmount,
    });

    // Save latest server package locally
    await saveLocalPackage(
      String(id),
      packageData
    );

    console.log(
      "💾 PACKAGE SAVED LOCALLY:",
      packageData
    );

  } else {
    throw new Error(
      `Package request failed: ${packageRes.status}`
    );
  }

} catch (packageError) {

  console.warn(
    "📴 PACKAGE SERVER UNAVAILABLE - USING OFFLINE PACKAGE:",
    packageError
  );

  try {
    const localPackage =
      await getLocalPackage(String(id));

    if (localPackage) {

      console.log(
        "💾 PACKAGE LOADED FROM OFFLINE DATABASE:",
        localPackage
      );

      setPackageInfo({
        totalAmount: Number(
          localPackage.totalAmount ??
          localPackage.total_package ??
          0
        ),

        remainingAmount: Number(
          localPackage.remainingAmount ??
          localPackage.remaining_package ??
          0
        ),
      });

    } else {

      console.warn(
        "⚠️ NO OFFLINE PACKAGE FOUND FOR HOUSE:",
        id
      );

    }

  } catch (offlinePackageError) {

    console.error(
      "❌ OFFLINE PACKAGE LOAD FAILED:",
      offlinePackageError
    );
  }
}
    // 5. Fetch commission controlled by this house
    try {
      const commissionKey =
        `house_commission_${id}`;

      const commissionRes = await fetch(
        `https://bingo-backend-ccn6.onrender.com/api/settings/house_commission_${id}`
      );

      if (commissionRes.ok) {
        const commissionData =
          await commissionRes.json();

        const commissionValue =
          Number(commissionData.value);

        console.log(
          "🏠 COMMISSION FROM SERVER:",
          commissionValue
        );

        setCommission(
          commissionValue
        );

        await saveLocalSetting(
          commissionKey,
          commissionValue
        );

        console.log(
          "💾 COMMISSION SAVED LOCALLY:",
          commissionValue
        );

      } else {
        throw new Error(
          `Commission request failed: ${commissionRes.status}`
        );
      }

    } catch (onlineCommissionError) {

      console.warn(
        "📴 COMMISSION SERVER UNAVAILABLE - USING LOCAL COMMISSION"
      );

      try {
        const commissionKey =
          `house_commission_${id}`;

        const localCommission =
          await getLocalSetting(
            commissionKey
          );

        if (
          localCommission &&
          localCommission.value !== undefined
        ) {
          const localValue =
            Number(localCommission.value);

          setCommission(
            localValue
          );

          console.log(
            "💾 OFFLINE COMMISSION LOADED:",
            localValue
          );
        }

      } catch (offlineCommissionError) {

        console.error(
          "❌ OFFLINE COMMISSION LOAD FAILED:",
          offlineCommissionError
        );
      }
    }

    

   // 6. Fetch Super Admin tier packages config
// 6. Fetch Super Admin tier packages config
const tiersRes = await fetch(
  `https://bingo-backend-ccn6.onrender.com/api/superadmin/tiers`
);

if (tiersRes.ok) {
  const tiersData =
    await tiersRes.json();

  setTierPackages({
    silver: tiersData.silver,
    gold: tiersData.gold,
    diamond: tiersData.diamond,
  });
}

} catch (err) {
  console.error(
    "Error fetching dashboard data from server:",
    err
  );
}
};
  
useEffect(() => {
    refreshDashboardData();

    // Listen for window focus to resync data
    window.addEventListener("focus", refreshDashboardData);
    return () => {
      window.removeEventListener("focus", refreshDashboardData);
    };
  }, [id]);
  async function updateSetting(key, value) {

  // =====================================================
  // 💾 ALWAYS SAVE LOCAL COPY FIRST
  // =====================================================

  try {

    await saveLocalSetting(
      key,
      value
    );

    console.log(
      `💾 LOCAL SETTING SAVED: ${key} = ${value}`
    );

  } catch (offlineError) {

    console.error(
      "❌ LOCAL SETTING SAVE FAILED:",
      offlineError
    );
  }

  // =====================================================
  // ☁️ TRY SERVER UPDATE
  // =====================================================

  try {

    console.log(
      `☁️ SAVING SETTING TO SERVER: ${key} = ${value}`
    );

    const response = await fetch(
      "https://bingo-backend-ccn6.onrender.com/api/settings",
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          key,
          value,
        }),
      }
    );

    const data =
      await response.json();

    if (!response.ok) {

      console.error(
        "❌ SERVER SAVE SETTING FAILED:",
        data
      );

      return false;
    }

    console.log(
      `✅ SERVER SETTING SAVED: ${key} = ${value}`,
      data
    );

    // Server is now synchronized
    await saveLocalSetting(
      key,
      value
    );

    return true;

  } catch (err) {

    console.warn(
      "📴 OFFLINE MODE - SETTING WILL REMAIN LOCAL:",
      key,
      value
    );

    return false;
  }
}

  // ==========================================================================
  // FETCH PERIODIC STATS FROM BACKEND PERFORMANCE API
  // ==========================================================================
  // ============================================================
// PERFORMANCE STATS
// ONLINE  → SERVER PERFORMANCE API
// OFFLINE → LOCAL INDEXEDDB GAMES
// ============================================================

useEffect(() => {
  console.log("🔥 PERFORMANCE EFFECT STARTED, HOUSE ID:", id);

  async function loadPerformance() {
    console.log("🔥 LOAD PERFORMANCE STARTED, HOUSE ID:", id);

    if (!id) return;

    // ========================================================
    // OFFLINE CALCULATION FUNCTION
    // ========================================================

    const calculateOfflinePerformance = async () => {
      try {
        const localGames =
          await getLocalGames(String(id));

        console.log(
          "💾 OFFLINE GAMES FOR PERFORMANCE:",
          localGames.length
        );

        // ======================================================
        // ETHIOPIA DATE PARTS
        // Africa/Addis_Ababa timezone
        // ======================================================

        const getEthiopiaDateParts = (dateValue) => {
          if (!dateValue) return null;

          const date = new Date(dateValue);

          if (Number.isNaN(date.getTime())) {
            return null;
          }

          const parts =
            new Intl.DateTimeFormat(
              "en-US",
              {
                timeZone: "Africa/Addis_Ababa",
                year: "numeric",
                month: "2-digit",
                day: "2-digit",
              }
            ).formatToParts(date);

          return {
            year: Number(
              parts.find(
                (p) => p.type === "year"
              )?.value
            ),

            month: Number(
              parts.find(
                (p) => p.type === "month"
              )?.value
            ),

            day: Number(
              parts.find(
                (p) => p.type === "day"
              )?.value
            ),
          };
        };

        // ======================================================
        // TODAY IN ETHIOPIA
        // ======================================================

        const today =
          getEthiopiaDateParts(new Date());

        if (!today) {
          throw new Error(
            "Could not determine Ethiopia date"
          );
        }

        // ======================================================
        // DATE → NUMBER
        // YYYYMMDD
        // ======================================================

        const dateToNumber = (date) => {
          if (!date) return null;

          return (
            date.year * 10000 +
            date.month * 100 +
            date.day
          );
        };

        const todayNumber =
          dateToNumber(today);

        // ======================================================
        // GET GAME DATE
        // ======================================================

        const getGameDate = (game) => {
          const value =
            game.created_at ||
            game.finished_at ||
            game.started_at ||
            game.game_date ||
            game.date;

          return getEthiopiaDateParts(value);
        };

        // ======================================================
        // PERIOD TOTALS
        // ======================================================

        let dailyCards = 0;
        let dailyCommission = 0;
        let dailyGames = 0;

        let weeklyCards = 0;
        let weeklyCommission = 0;
        let weeklyGames = 0;

        let monthlyCards = 0;
        let monthlyCommission = 0;
        let monthlyGames = 0;

        let yearlyCards = 0;
        let yearlyCommission = 0;
        let yearlyGames = 0;

        // ======================================================
        // WEEK START
        // MONDAY → SUNDAY
        // ======================================================

        const todayDate = new Date(
          today.year,
          today.month - 1,
          today.day
        );

        const dayOfWeek =
          todayDate.getDay();

        const daysFromMonday =
          dayOfWeek === 0
            ? 6
            : dayOfWeek - 1;

        const weekStart = new Date(
          todayDate
        );

        weekStart.setDate(
          todayDate.getDate() -
            daysFromMonday
        );

        const weekStartNumber =
          Number(
            `${weekStart.getFullYear()}${String(
              weekStart.getMonth() + 1
            ).padStart(2, "0")}${String(
              weekStart.getDate()
            ).padStart(2, "0")}`
          );

        // ======================================================
        // PROCESS LOCAL GAMES
        // ======================================================

        localGames.forEach((game) => {
          const gameDate =
            getGameDate(game);

          if (!gameDate) return;

          const gameNumber =
            dateToNumber(gameDate);

          if (!gameNumber) return;

          // ====================================================
          // CARDS
          // ====================================================

          const cards = Number(
            game.cards_sold ??
            game.cardsSold ??
            0
          );

          // ====================================================
          // COMMISSION
          // ====================================================

          const commission = Number(
            game.house_commission ??
            game.commission_earned ??
            game.commissionDeducted ??
            game.commission ??
            0
          );

          // ====================================================
          // DAILY
          // ====================================================

          if (
            gameNumber ===
            todayNumber
          ) {
            dailyCards += cards;
            dailyCommission += commission;
            dailyGames += 1;
          }

          // ====================================================
          // WEEKLY
          // ====================================================

          if (
            gameNumber >=
              weekStartNumber &&
            gameNumber <=
              todayNumber
          ) {
            weeklyCards += cards;
            weeklyCommission += commission;
            weeklyGames += 1;
          }

          // ====================================================
          // MONTHLY
          // ====================================================

          if (
            gameDate.year ===
              today.year &&
            gameDate.month ===
              today.month
          ) {
            monthlyCards += cards;
            monthlyCommission += commission;
            monthlyGames += 1;
          }

          // ====================================================
          // YEARLY
          // ====================================================

          if (
            gameDate.year ===
            today.year
          ) {
            yearlyCards += cards;
            yearlyCommission += commission;
            yearlyGames += 1;
          }
        });

        // ======================================================
        // FINAL OFFLINE PERFORMANCE
        // ======================================================

        const offlinePerformance = {
          daily: {
            cards: dailyCards,
            commission: dailyCommission,
            games: dailyGames,
          },

          weekly: {
            cards: weeklyCards,
            commission: weeklyCommission,
            games: weeklyGames,
          },

          monthly: {
            cards: monthlyCards,
            commission: monthlyCommission,
            games: monthlyGames,
          },

          yearly: {
            cards: yearlyCards,
            commission: yearlyCommission,
            games: yearlyGames,
          },
        };

        setPeriodicStats(
          offlinePerformance
        );

        console.log(
          "💾 OFFLINE PERFORMANCE CALCULATED:",
          offlinePerformance
        );

      } catch (offlinePerformanceError) {
        console.error(
          "❌ OFFLINE PERFORMANCE CALCULATION FAILED:",
          offlinePerformanceError
        );

        setPeriodicStats({
          daily: {
            cards: 0,
            commission: 0,
            games: 0,
          },

          weekly: {
            cards: 0,
            commission: 0,
            games: 0,
          },

          monthly: {
            cards: 0,
            commission: 0,
            games: 0,
          },

          yearly: {
            cards: 0,
            commission: 0,
            games: 0,
          },
        });
      }
    };

    // ========================================================
    // 1. ALREADY OFFLINE → DO NOT TRY SERVER
    // ========================================================

    if (!navigator.onLine) {
      console.log(
        "📴 HOUSE DASHBOARD OFFLINE - USING LOCAL PERFORMANCE"
      );

      await calculateOfflinePerformance();

      return;
    }

    // ========================================================
    // 2. ONLINE → TRY SERVER FIRST
    // ========================================================

    try {
      const response = await fetch(
        `https://bingo-backend-ccn6.onrender.com/api/games/house/${id}/performance`
      );

      if (!response.ok) {
        throw new Error(
          `Performance request failed: ${response.status}`
        );
      }

      const data = await response.json();

      console.log(
        "🔥 FULL PERFORMANCE RESPONSE:",
        data
      );

      if (
        data.success &&
        data.performance
      ) {
        setPeriodicStats({
          daily: {
            cards: Number(
              data.performance.daily_cards || 0
            ),
            commission: Number(
              data.performance.daily_commission || 0
            ),
            games: Number(
              data.performance.daily_games || 0
            ),
          },

          weekly: {
            cards: Number(
              data.performance.weekly_cards || 0
            ),
            commission: Number(
              data.performance.weekly_commission || 0
            ),
            games: Number(
              data.performance.weekly_games || 0
            ),
          },

          monthly: {
            cards: Number(
              data.performance.monthly_cards || 0
            ),
            commission: Number(
              data.performance.monthly_commission || 0
            ),
            games: Number(
              data.performance.monthly_games || 0
            ),
          },

          yearly: {
            cards: Number(
              data.performance.yearly_cards || 0
            ),
            commission: Number(
              data.performance.yearly_commission || 0
            ),
            games: Number(
              data.performance.yearly_games || 0
            ),
          },
        });

        console.log(
          "☁️ PERFORMANCE LOADED FROM SERVER"
        );

        return;
      }

      throw new Error(
        "Invalid performance response"
      );

    } catch (onlinePerformanceError) {

      // ======================================================
      // 3. SERVER FAILED WHILE ONLINE → LOCAL FALLBACK
      // ======================================================

      console.warn(
        "⚠️ PERFORMANCE SERVER UNAVAILABLE - USING LOCAL PERFORMANCE:",
        onlinePerformanceError
      );

      await calculateOfflinePerformance();
    }
  }

  loadPerformance();
}, [id]);
 // ==========================================================================
// SORT ALL HOUSE GAMES: NEWEST → OLDEST
// WORKS WITH ONLINE + OFFLINE GAME RECORDS
// ==========================================================================

const getGameTimestamp = (game) => {
  const value =
    game.created_at ||
    game.finished_at ||
    game.started_at ||
    game.game_date ||
    game.date;

  if (!value) return 0;

  const timestamp =
    new Date(value).getTime();

  return Number.isNaN(timestamp)
    ? 0
    : timestamp;
};

const sortedHouseGames = useMemo(
  () =>
    [...houseGames].sort(
      (a, b) => getGameTimestamp(b) - getGameTimestamp(a) 
    ),
  [houseGames]
);


// ==========================================================================
// FILTER GAME HISTORY BY SELECTED CALENDAR PERIOD
// ETHIOPIAN CALENDAR DAY/WEEK/MONTH/YEAR
// ==========================================================================

const getEthiopiaDateParts = (dateValue) => {
  if (!dateValue) return null;

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  const parts = ethiopiaDateFormatter.formatToParts(date);

  return {
    year: Number(
      parts.find(
        (p) => p.type === "year"
      )?.value
    ),

    month: Number(
      parts.find(
        (p) => p.type === "month"
      )?.value
    ),

    day: Number(
      parts.find(
        (p) => p.type === "day"
      )?.value
    ),
  };
};


const getEthiopiaToday = () => {
  return getEthiopiaDateParts(
    new Date()
  );
};


const getGameDateParts = (game) => {
  const value =
    game.created_at ||
    game.finished_at ||
    game.started_at ||
    game.game_date ||
    game.date;

  return getEthiopiaDateParts(value);
};


const isSameDate = (a, b) => {
  return (
    a &&
    b &&
    a.year === b.year &&
    a.month === b.month &&
    a.day === b.day
  );
};


// ==========================================================================
// FILTER GAME HISTORY
// ==========================================================================

const filteredHouseGames =
  sortedHouseGames.filter((game) => {

    const gameDate =
      getGameDateParts(game);

    if (!gameDate) {
      return false;
    }

    const today =
      getEthiopiaToday();


    // ============================================================
    // DAILY
    // TODAY'S ETHIOPIAN CALENDAR DAY ONLY
    // ============================================================

    if (selectedPeriod === "daily") {
      return isSameDate(
        gameDate,
        today
      );
    }


    // ============================================================
    // WEEKLY
    // CURRENT MONDAY → SUNDAY WEEK
    // ============================================================

    if (selectedPeriod === "weekly") {

      const gameDateObj =
        new Date(
          Date.UTC(
            gameDate.year,
            gameDate.month - 1,
            gameDate.day
          )
        );

      const todayObj =
        new Date(
          Date.UTC(
            today.year,
            today.month - 1,
            today.day
          )
        );

      const day =
        todayObj.getUTCDay();

      // Monday = first day of week
      const daysFromMonday =
        day === 0
          ? 6
          : day - 1;

      const weekStart =
        new Date(todayObj);

      weekStart.setUTCDate(
        weekStart.getUTCDate() -
        daysFromMonday
      );

      const weekEnd =
        new Date(weekStart);

      weekEnd.setUTCDate(
        weekEnd.getUTCDate() + 7
      );

      return (
        gameDateObj >= weekStart &&
        gameDateObj < weekEnd
      );
    }


    // ============================================================
    // MONTHLY
    // CURRENT CALENDAR MONTH
    // ============================================================

    if (selectedPeriod === "monthly") {
      return (
        gameDate.year === today.year &&
        gameDate.month === today.month
      );
    }


    // ============================================================
    // YEARLY
    // CURRENT CALENDAR YEAR
    // ============================================================

    if (selectedPeriod === "yearly") {
      return (
        gameDate.year === today.year
      );
    }

    return false;
  });


// ==========================================================================
// COMMON HOUSE COMMISSION CALCULATION
//
// ONLINE + OFFLINE USE THE SAME CALCULATION
//
// EXAMPLE:
// GROSS = 100
// COMMISSION = 20%
// HOUSE COMMISSION EARNED = 20
// NET = 20
// ==========================================================================

const calculateGameMoney = (game) => {

  if (!game) {
    return {
      gross: 0,
      commissionPercent: 0,
      commissionAmount: 0,
      net: 0,
      cards: 0,
      bet: 0,
    };
  }


  // ============================================================
  // CARDS SOLD
  // ============================================================

  const cards = Number(
    game.cards_sold ??
    game.cardsSold ??
    game.soldCartelas?.length ??
    0
  );


  // ============================================================
  // BET PER CARTELA
  // ============================================================

  const bet = Number(
    game.bet ??
    game.bet_amount ??
    0
  );


  // ============================================================
  // GROSS
  // ============================================================

  const storedGross =
    Number(
      game.grossIncome ??
      game.gross_income ??
      game.totalIncome ??
      NaN
    );

  const calculatedGross =
    bet * cards;

  const gross =
    Number.isFinite(storedGross)
      ? storedGross
      : calculatedGross;


  // ============================================================
  // COMMISSION PERCENTAGE
  //
  // Examples:
  // game.commission = 20
  // means 20%
  //
  // game.house_commission_percent = 20
  // also means 20%
  // ============================================================

  let commissionPercent =
    Number(
      game.commission_percent ??
      game.house_commission_percent ??
      game.commissionPercentage ??
      game.houseCommissionPercent ??
      game.commission ??
      NaN
    );


  if (
    !Number.isFinite(
      commissionPercent
    )
  ) {
    commissionPercent = 0;
  }


  // ============================================================
  // HOUSE COMMISSION EARNED
  //
  // FIRST USE STORED ACTUAL ETB AMOUNT
  // IF AVAILABLE.
  //
  // OTHERWISE CALCULATE:
  //
  // GROSS × COMMISSION %
  // ============================================================

  let commissionAmount =
    Number(
      game.commissionDeducted ??
      game.commission_earned ??
      game.house_commission_amount ??
      NaN
    );


  // ============================================================
  // SOME ONLINE RECORDS STORE THE ACTUAL
  // HOUSE COMMISSION EARNED IN house_commission.
  //
  // IMPORTANT:
  // We only use it as an actual amount when it is
  // explicitly available.
  // ============================================================

  if (
    !Number.isFinite(
      commissionAmount
    )
  ) {

    const storedHouseCommission =
      Number(
        game.house_commission
      );

    if (
      Number.isFinite(
        storedHouseCommission
      )
    ) {
      commissionAmount =
        storedHouseCommission;
    }
  }


  // ============================================================
  // IF NO ACTUAL COMMISSION AMOUNT EXISTS,
  // CALCULATE IT FROM GROSS + COMMISSION %
  // ============================================================

  if (
    !Number.isFinite(
      commissionAmount
    )
  ) {

    commissionAmount =
      gross *
      (
        commissionPercent /
        100
      );
  }


  // ============================================================
  // NET
  //
  // FOR HOUSE DASHBOARD:
  //
  // NET = HOUSE COMMISSION EARNED
  //
  // NOT:
  // gross - commission
  // ============================================================

  const net =
    commissionAmount;


  return {

    gross:
      Number(gross) || 0,

    commissionPercent:
      Number(
        commissionPercent
      ) || 0,

    commissionAmount:
      Number(
        commissionAmount
      ) || 0,

    net:
      Number(net) || 0,

    cards,

    bet,
  };
};


// ==========================================================================
// DETAILED GAME HISTORY NET
//
// NET = TOTAL HOUSE COMMISSION EARNED
// ONLINE + OFFLINE
// ==========================================================================

const detailedHistoryNet =
  filteredHouseGames.reduce(
    (total, game) => {

      const money =
        calculateGameMoney(game);

      return (
        total +
        money.commissionAmount
      );
    },
    0
  );


// ==========================================================================
// PREVIOUS DAYS SUMMARY
//
// NET = HOUSE COMMISSION EARNED
// ONLINE + OFFLINE
// ==========================================================================

const previousDaysSummary =
  Object.values(

    houseGames.reduce(
      (groups, game) => {

        const dateValue =
          game.created_at ||
          game.finished_at ||
          game.started_at ||
          game.game_date ||
          game.date;

        const dateParts =
          getEthiopiaDateParts(
            dateValue
          );

        if (!dateParts) {
          return groups;
        }


        const today =
          getEthiopiaToday();


        // ========================================================
        // DO NOT PUT TODAY'S GAMES
        // INTO PREVIOUS DAYS SUMMARY
        // ========================================================

        if (
          isSameDate(
            dateParts,
            today
          )
        ) {
          return groups;
        }


        const dateKey =
          `${dateParts.year}-${String(
            dateParts.month
          ).padStart(2, "0")}-${String(
            dateParts.day
          ).padStart(2, "0")}`;


        // ========================================================
        // SAME CALCULATION FOR ONLINE + OFFLINE
        // ========================================================

        const money =
          calculateGameMoney(game);


        if (!groups[dateKey]) {

          groups[dateKey] = {

            year:
              dateParts.year,

            month:
              dateParts.month,

            day:
              dateParts.day,

            // NET = HOUSE COMMISSION EARNED
            netProfit: 0,
          };
        }


        // ========================================================
        // ADD HOUSE COMMISSION EARNED
        //
        // Example:
        // Gross 100 × 20% = 20
        // Net = 20
        // ========================================================

        groups[dateKey].netProfit +=
          money.commissionAmount;


        return groups;
      },
      {}
    )
  ).sort(
    (a, b) => {

      const dateA =
        Date.UTC(
          a.year,
          a.month - 1,
          a.day
        );

      const dateB =
        Date.UTC(
          b.year,
          b.month - 1,
          b.day
        );

      return dateB - dateA;
    }
  );
  // ==========================================================================
  // ISOLATED DELETE FUNCTION FOR THE SELECTED PERIOD ONLY (VIA BACKEND)
  // ==========================================================================
  const handleDeletePeriodData = async () => {
    let label = "Daily (Past 24 Hours)";
    let minDays = 0;
    let maxDays = 1;

    if (selectedPeriod === "weekly") {
      label = "Weekly (Days 2 to 7)";
      minDays = 1;
      maxDays = 7;
    } else if (selectedPeriod === "monthly") {
      label = "Monthly (Days 8 to 30)";
      minDays = 7;
      maxDays = 30;
    } else if (selectedPeriod === "yearly") {
      label = "Yearly (Days 31 to 365)";
      minDays = 30;
      maxDays = 365;
    }

    const confirmDelete = window.confirm(
      `Are you sure you want to delete ONLY the ${label} game records from the database? This will preserve your other performance periods.`
    );

    if (!confirmDelete) return;

    try {
      const response = await fetch(`https://bingo-backend-ccn6.onrender.com/api/games/house/${id}/period`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ period: selectedPeriod, minDays, maxDays }),
      });

      const data = await response.json();
      if (!response.ok) {
        alert(data.error || "Failed to delete period records");
        return;
      }

      refreshDashboardData();
      alert(`Successfully deleted ${label} records from database!`);
    } catch (err) {
      console.error(err);
      alert("Cannot connect to server.");
    }
  };



  // ==========================================================================
  // XY GRAPH LOGIC: DAILY PERFORMANCE AGGREGATION
  // ==========================================================================
  const dailyGraphData = houseGames.reduce((acc, game) => {
    const dateKey = game.date ? new Date(game.date).toISOString().split("T")[0] : new Date().toISOString().split("T")[0];
    
    const cartelasCount = Number(game.cards_sold ?? game.cardsSold ?? game.soldCartelas?.length ?? 0);
    const betAmount = Number(game.bet) || 50;
    const grossPool = betAmount * cartelasCount;
    const commissionRate = Number(game.commission) || 15;
    
    const calculatedCommission = Number(game.house_commission ?? game.commission_earned ?? (grossPool * (commissionRate / 100)));

    if (!acc[dateKey]) {
      acc[dateKey] = { date: dateKey, totalCardsSold: 0, totalCommission: 0, totalRoundsPlayed: 0 };
    }

    acc[dateKey].totalCardsSold += cartelasCount;
    acc[dateKey].totalCommission += calculatedCommission;
    acc[dateKey].totalRoundsPlayed += 1;

    return acc;
  }, {});

  const sortedDailyGraph = history.summary
  ? history.summary
      .map(day => ({
        date: day.date,
        totalCardsSold: day.cards,
        totalCommission: day.net,
        totalRoundsPlayed: day.games,
      }))
      .reverse()
  : Object.values(dailyGraphData).sort(
      (a, b) => new Date(a.date) - new Date(b.date)
    );
  function editCashier(cashier) {
    const cashierUsername = cashier.username || cashier.name || cashier.cashier_name || "";
    const cashierPhone = cashier.phone || cashier.telephone || cashier.mobile || "";

    setEditingCashierId(cashier.id);
    setUsername(cashierUsername);
    setPassword(""); 
    setPhone(cashierPhone);
  }

  async function handleCreateCashier(e) {
    e.preventDefault();

    if (!username || !password) {
      alert("Please fill in the required fields.");
      return;
    }

    try {
      let response;

      if (editingCashierId) {
        response = await fetch(
          `https://bingo-backend-ccn6.onrender.com/api/cashiers/${editingCashierId}`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              username,
              password,
              phone,
              house_id: id,
            }),
          }
        );
      } else {
        response = await fetch("https://bingo-backend-ccn6.onrender.com/api/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username,
            password,
            phone: phone || "N/A",
            role: "Cashier",
            house_id: id,
            status: "Active",
          }),
        });
      }

      const data = await response.json();

      if (!response.ok) {
        alert(data.error || "Operation failed");
        return;
      }

      alert(editingCashierId
        ? "Cashier updated successfully!"
        : "Cashier created successfully!");

      setEditingCashierId(null);
      setUsername("");
      setPassword("");
      setPhone("");

      refreshDashboardData();

    } catch (err) {
      console.error(err);
      alert("Cannot connect to server.");
    }
  }

  // Modern UI Inline Styles - Midnight Dark Theme
  const colors = {
    background: "#0b0f19",
    cardBg: "rgba(30, 41, 59, 0.45)",
    cardBorder: "rgba(56, 189, 248, 0.15)",
    activeCardBorder: "#0ea5e9",
    activeCardBg: "rgba(14, 165, 233, 0.18)",
    textMain: "#f8fafc",
    textMuted: "#94a3b8",
    accentBlue: "#0ea5e9",
    accentSky: "#38bdf8",
    accentCyan: "#2dd4bf",
    accentRed: "#f43f5e",
    accentPurple: "#a855f7",
  };

  const styles = {
    container: {
      fontFamily: "'Segoe UI', Roboto, sans-serif",
      color: colors.textMain,
      background: colors.background,
      padding: "30px",
      minHeight: "100vh",
      maxHeight: "100vh",
      overflowY: "auto", 
      WebkitOverflowScrolling: "touch",
      boxSizing: "border-box",
    },
    headerSection: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: "30px",
      flexWrap: "wrap",
      gap: "15px",
    },
    mainTitle: {
      color: colors.textMain,
      margin: 0,
      fontSize: "30px",
      fontWeight: "700",
      textTransform: "uppercase",
      letterSpacing: "-0.5px",
    },
    houseBadge: {
      backgroundColor: "rgba(30, 41, 59, 0.8)",
      border: `1px solid ${colors.cardBorder}`,
      color: colors.textMuted,
      padding: "8px 16px",
      borderRadius: "20px",
      fontSize: "14px",
      fontWeight: "600",
    },
    grid: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
      gap: "24px",
      marginBottom: "30px",
    },
    card: {
      backgroundColor: colors.cardBg,
      border: `1px solid ${colors.cardBorder}`,
      backdropFilter: "blur(16px)",
      padding: "24px",
      borderRadius: "16px",
    },
    packageCard: {
      background: "linear-gradient(135deg, #0284c7 0%, #0369a1 100%)",
      color: "white",
      padding: "24px",
      borderRadius: "16px",
      boxShadow: "0 10px 25px rgba(2, 132, 199, 0.25)",
      border: "1px solid rgba(255,255,255,0.1)",
      overflow: "visible",
    },
    buyPackageBtn: {
      width: "100%",
      padding: "10px 16px",
      marginTop: "16px",
      backgroundColor: "#ffffff",
      color: "#0284c7",
      border: "none",
      borderRadius: "10px",
      fontWeight: "700",
      fontSize: "14px",
      cursor: "pointer",
      boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
      transition: "all 0.2s ease",
    },
    financeToggleBtn: {
      padding: "6px 14px",
      backgroundColor: "rgba(14, 165, 233, 0.2)",
      color: colors.accentSky,
      border: `1px solid ${colors.accentSky}`,
      borderRadius: "8px",
      fontWeight: "600",
      fontSize: "12px",
      cursor: "pointer",
      transition: "all 0.2s ease",
    },
    tierDisplayContainer: {
      display: "flex",
      justifyContent: "space-between",
      gap: "8px",
      marginTop: "16px",
      paddingTop: "14px",
      borderTop: "1px solid rgba(255, 255, 255, 0.2)",
      width: "100%",
      boxSizing: "border-box",
      flexWrap: "wrap",
    },
    tierBadge: {
      flex: "1 1 30%",
      backgroundColor: "rgba(0, 0, 0, 0.25)",
      borderRadius: "10px",
      padding: "8px 6px",
      textAlign: "center",
      border: "1px solid rgba(255, 255, 255, 0.15)",
      minWidth: "80px",
      boxSizing: "border-box",
    },
    cardTitle: {
      margin: "0 0 20px 0",
      fontSize: "18px",
      color: colors.textMain,
      fontWeight: "600",
      borderBottom: "1px solid rgba(255,255,255,0.08)",
      paddingBottom: "8px",
    },
    sectionTitle: {
      fontSize: "20px",
      color: colors.accentSky,
      marginBottom: "0px",
      fontWeight: "600",
      letterSpacing: "0.5px",
    },
    linkButton: {
      display: "inline-block",
      padding: "12px 24px",
      backgroundColor: colors.accentBlue,
      color: "#ffffff",
      textDecoration: "none",
      borderRadius: "10px",
      fontWeight: "600",
      fontSize: "15px",
      boxShadow: "0 4px 15px rgba(14, 165, 233, 0.3)",
    },
    tableWrapper: {
      overflowX: "auto", 
      width: "100%",
      borderRadius: "16px",
      border: `1px solid ${colors.cardBorder}`,
      boxShadow: "0 10px 30px rgba(0,0,0,0.3)",
      marginBottom: "10px",
    },
    table: {
      width: "100%",
      borderCollapse: "collapse",
      backgroundColor: "rgba(22, 30, 49, 0.7)",
      color: colors.textMain,
    },
    th: {
      backgroundColor: "rgba(15, 23, 42, 0.9)",
      color: colors.accentSky,
      textAlign: "left",
      padding: "16px 20px",
      fontWeight: "600",
      fontSize: "14px",
      borderBottom: `1px solid ${colors.cardBorder}`,
    },
    td: {
      padding: "14px 20px",
      borderBottom: "1px solid rgba(255, 255, 255, 0.04)",
      color: colors.textMain,
      fontSize: "15px",
    },
    showMoreBtn: {
      width: "100%",
      padding: "14px",
      background: "rgba(14, 165, 233, 0.15)",
      border: `1px solid ${colors.accentSky}`,
      color: colors.accentSky,
      borderRadius: "12px",
      fontWeight: "600",
      fontSize: "15px",
      cursor: "pointer",
      marginTop: "12px",
      transition: "all 0.2s ease-in-out",
      textAlign: "center",
    },
    deleteBtn: {
      padding: "12px 24px",
      backgroundColor: "rgba(244, 63, 94, 0.2)",
      color: colors.accentRed,
      border: `1px solid ${colors.accentRed}`,
      borderRadius: "10px",
      fontWeight: "700",
      fontSize: "14px",
      cursor: "pointer",
      transition: "all 0.2s ease",
      boxShadow: "0 4px 12px rgba(244, 63, 94, 0.2)",
    }
  };

  // SVG XY Plot Calculation Helper
  const renderXYGraph = () => {
    if (sortedDailyGraph.length === 0) {
      return (
        <div style={{ textAlign: "center", color: colors.textMuted, padding: "40px" }}>
          No performance records available to render XY plot.
        </div>
      );
    }

    const svgWidth = 700;
    const svgHeight = 260;
    const padding = 40;

    const maxCards = Math.max(...sortedDailyGraph.map(d => d.totalCardsSold), 1);
    const maxComm = Math.max(...sortedDailyGraph.map(d => d.totalCommission), 1);
    const maxRounds = Math.max(...sortedDailyGraph.map(d => d.totalRoundsPlayed), 1);

    const getX = (index) => {
      if (sortedDailyGraph.length === 1) return svgWidth / 2;
      return padding + (index * (svgWidth - 2 * padding)) / (sortedDailyGraph.length - 1);
    };

    const getYCards = (val) => svgHeight - padding - (val / maxCards) * (svgHeight - 2 * padding);
    const getYComm = (val) => svgHeight - padding - (val / maxComm) * (svgHeight - 2 * padding);
    const getYRounds = (val) => svgHeight - padding - (val / maxRounds) * (svgHeight - 2 * padding);

    const cardsPoints = sortedDailyGraph.map((d, i) => `${getX(i)},${getYCards(d.totalCardsSold)}`).join(" ");
    const commPoints = sortedDailyGraph.map((d, i) => `${getX(i)},${getYComm(d.totalCommission)}`).join(" ");
    const roundsPoints = sortedDailyGraph.map((d, i) => `${getX(i)},${getYRounds(d.totalRoundsPlayed)}`).join(" ");

    return (
      <div style={{ width: "100%", overflowX: "auto" }}>
        <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} style={{ width: "100%", height: "260px", overflow: "visible" }}>
          <line x1={padding} y1={padding} x2={padding} y2={svgHeight - padding} stroke="rgba(255,255,255,0.2)" strokeWidth="2" />
          <line x1={padding} y1={svgHeight - padding} x2={svgWidth - padding} y2={svgHeight - padding} stroke="rgba(255,255,255,0.2)" strokeWidth="2" />

          {[0.25, 0.5, 0.75, 1].map((ratio, idx) => {
            const y = svgHeight - padding - ratio * (svgHeight - 2 * padding);
            return (
              <line key={idx} x1={padding} y1={y} x2={svgWidth - padding} y2={y} stroke="rgba(255,255,255,0.05)" strokeDasharray="4" />
            );
          })}

          <polyline fill="none" stroke={colors.accentSky} strokeWidth="3" points={cardsPoints} />
          <polyline fill="none" stroke={colors.accentCyan} strokeWidth="3" points={commPoints} />
          <polyline fill="none" stroke={colors.accentPurple} strokeWidth="3" points={roundsPoints} />

          {sortedDailyGraph.map((d, i) => {
            const x = getX(i);
            return (
              <g key={i}>
                <circle cx={x} cy={getYCards(d.totalCardsSold)} r="5" fill={colors.accentSky} />
                <circle cx={x} cy={getYComm(d.totalCommission)} r="5" fill={colors.accentCyan} />
                <circle cx={x} cy={getYRounds(d.totalRoundsPlayed)} r="5" fill={colors.accentPurple} />
                
                <text x={x} y={svgHeight - 12} fill={colors.textMuted} fontSize="11" textAnchor="middle">
                  {new Date(d.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    );
  };
// ============================================================
// SELECTED PREVIOUS DAY GAME LOGS
// ============================================================
// ============================================================
// LOAD ONLY SELECTED PREVIOUS DAY GAME LOGS
// ============================================================
const loadPreviousDayGames = async (day, append = false) => {
  if (!day) return;

  const request = ++previousRequest.current;

  setLoadingPreviousDayGames(true);
  setPreviousDayError("");

  if (!append) {
    setSelectedPreviousDayGames([]);
    setPreviousDayHasMore(false);
    previousOffset.current = 0;
    setVisiblePreviousDayLogs(5);
  }

  try {
    const page = await history.fetchDay(
      day.date,
      append ? previousOffset.current : 0
    );

    if (request !== previousRequest.current) return;

    setSelectedPreviousDayGames(previous => {
      const existing = append ? previous : [];
      const seen = new Set(
        existing.map(game => String(game.id))
      );

      return [
        ...existing,
        ...page.games.filter(
          game => !seen.has(String(game.id))
        ),
      ];
    });

    previousOffset.current = page.nextOffset;
    setPreviousDayHasMore(page.hasMore);

    if (append) {
      setVisiblePreviousDayLogs(
        count => count + page.games.length
      );
    }
  } catch (error) {
    if (request === previousRequest.current) {
      console.error("Previous-day history failed:", error);
      setPreviousDayError(
        "History could not load. Please retry."
      );
    }
  } finally {
    if (request === previousRequest.current) {
      setLoadingPreviousDayGames(false);
    }
  }
};
  return (
    <div style={styles.container}>
      {/* Top Header */}
      <div
        style={{
          ...styles.headerSection,
          display: "flex",
          alignItems: "center",
          gap: "12px",
          position: "relative",
        }}
      >
        <button
          type="button"
          onClick={() => navigate("/")}
          title="Back to Login"
          style={{
            border: "none",
            background: "transparent",
            color: "inherit",
            cursor: "pointer",
            fontSize: "30px",
            fontWeight: "700",
            lineHeight: "1",
            padding: "2px 8px",
            margin: 0,
          }}
        >
          ←
        </button>

        <div>
          <h1 style={styles.mainTitle}>
            HOUSE DASHBOARD ({currentHouseUser.name || id})
          </h1>

          <span style={styles.houseBadge}>
            House ID: {id}
          </span>
        </div>
      </div>

      {/* Top Overview Cards Grid */}
      <div style={styles.grid}>
        {/* Package Card */}
        <div style={styles.packageCard}>
          <h2 style={{ margin: "0 0 15px 0", fontSize: "55px", fontWeight: "900" }}>House Packages</h2>
          <div style={{ marginBottom: "15px" }}>
            <span style={{ fontSize: "51px", opacity: 0.7, fontWeight: "700", letterSpacing: "0.5px" }}>TOTAL PACKAGES ADDED</span>
            <h2 style={{ margin: 0, fontSize: "58px", fontWeight: "700" }}>{packageInfo.totalAmount} ETB</h2>
          </div>
          <div>
            <span style={{ fontSize: "51px", opacity: 0.7, fontWeight: "700", letterSpacing: "0.5px" }}>REMAINING BALANCE</span>
            <h2 style={{ margin: 0, fontSize: "58px", color: colors.accentCyan, fontWeight: "700" }}>{packageInfo.remainingAmount.toFixed(2)} ETB</h2>
          </div>

          <button 
            style={styles.buyPackageBtn}
          
            onClick={() => alert("Redirecting to Buy Package requested from Super Admin...")}
          >
            Buy Package
          </button>

          <div style={styles.tierDisplayContainer}>
            <div style={styles.tierBadge}>
              <div style={{ fontSize: "20px", fontWeight: "700", color: "#e2e8f0", textTransform: "uppercase" }}>Silver</div>
              <div style={{ fontSize: "20px", fontWeight: "700", marginTop: "2px", wordBreak: "break-word", lineHeight: "1.2" }}>{tierPackages.silver}</div>
            </div>
            <div style={styles.tierBadge}>
              <div style={{ fontSize: "20px", fontWeight: "700", color: "#fde047", textTransform: "uppercase" }}>Gold</div>
              <div style={{ fontSize: "20px", fontWeight: "700", marginTop: "2px", wordBreak: "break-word", lineHeight: "1.2" }}>{tierPackages.gold}</div>
            </div>
            <div style={styles.tierBadge}>
              <div style={{ fontSize: "20px", fontWeight: "700", color: "#67e8f9", textTransform: "uppercase" }}>Diamond</div>
              <div style={{ fontSize: "20px", fontWeight: "700", marginTop: "2px", wordBreak: "break-word", lineHeight: "1.2" }}>{tierPackages.diamond}</div>
            </div>
          </div>
        </div>

        {/* Navigation / Actions Card */}
        <div style={styles.card}>
          <h2 style={styles.cardTitle}>House Actions</h2>
          <p style={{ color: colors.textMuted, marginBottom: "20px" }}>Manage and oversee house cashier accounts and credentials.</p>
          <div style={{ display: "flex",fontSize: "50px", gap: "10px", flexWrap: "wrap" }}>
            <Link to={`/manage-cashiers/${id}`} style={styles.linkButton}>Manage Cashiers</Link>
          </div>
        </div>
      </div>

      {/* FINANCE CONTROLS - Directly Above Game History Logs */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "15px", marginTop: "45px", marginBottom: "15px", flexWrap: "wrap" }}>
        <h2 style={styles.sectionTitle}>Detailed Game History Logs</h2>
        
        <button
          onClick={() => setShowFinance(!showFinance)}
          style={styles.financeToggleBtn}
        >
         {showFinance ? (
  "BACK"
) : (
  <>
    <span>Koomishinicha  jijjiiri \</span>
    <span>ኮሚሽኑን ይቀይሩ</span>
  </>
)}
        </button>
      </div>

      {showFinance && (
        <div
          className="finance-panel"
          style={{
            padding: "30px 23px",
            marginBottom: "20px",
            backgroundColor: "rgba(30, 41, 59, 0.45)",
            borderRadius: "12px",
            border: `1px solid ${colors.cardBorder}`,
            display: "flex",
            alignItems: "center",
            gap: "10px"
          }}
        >
          <label style={{ fontSize: "33px", color: colors.textMain, fontWeight: "600" }}>
            Commission %:{" "}
          </label>

          <input
            type="number"
            min="0"
            max="100"
            value={commission}
            onChange={(e) => {
              const value = e.target.value;

              if (value === "") {
                setCommission("");
                return;
              }

              const val = Number(value);

              if (val < 0 || val > 100) {
                return;
              }

              setCommission(val);
            }}
            onBlur={async () => {
              const saved = await updateSetting(
                `house_commission_${id}`,
                commission
              );

              if (saved) {
                console.log(
                  `✅ HOUSE ${id} COMMISSION UPDATED TO ${commission}%`
                );
              }
            }}
            className="finance-input"
            style={{
              padding: "6px 10px",
              fontSize: "33px",
              borderRadius: "6px",
              border: "1px solid rgba(255, 255, 255, 0.15)",
              background: "rgba(15, 23, 42, 0.8)",
              color: "#fff",
              width: "80px",
              outline: "none"
            }}
          />
        </div>
      )}

    
{/* =========================================================
    HOUSE HISTORY
    TODAY = FULL HISTORY
    PREVIOUS DAYS = NET ONLY
========================================================= */}

{(() => {
  const today = getEthiopiaToday();

  /*
   * USE THE SAME HOUSE GAMES DATA
   * THAT YOUR EXISTING CODE ALREADY USES.
   *
   * If online data exists -> houseGames contains it.
   * If offline -> your getLocalGames(id) fallback fills houseGames.
   */
  const todayGames = sortedHouseGames.filter((game) =>
    isSameDate(getGameDateParts(game), today)
  );

  const previousDaysMap = {};

  sortedHouseGames.forEach((game) => {
    const gameDate = getGameDateParts(game);

    if (!gameDate) return;

    /*
     * Do not include today's games
     * in Previous Days Summary.
     */
    if (isSameDate(gameDate, today)) return;

    const dateKey =
      `${gameDate.year}-${String(gameDate.month).padStart(2, "0")}-${String(gameDate.day).padStart(2, "0")}`;

    /*
     * KEEP YOUR ORIGINAL CARTELA CALCULATION
     */
    const cartelasCount = Number(
      game.cards_sold ??
      game.cardsSold ??
      game.soldCartelas?.length ??
      0
    );

    /*
     * KEEP YOUR ORIGINAL BET CALCULATION
     */
    const betAmount = Number(game.bet) || 50;

    const grossPool =
      betAmount * cartelasCount;

    /*
     * KEEP YOUR ORIGINAL COMMISSION LOGIC
     *
     * First use actual house commission.
     * If it does not exist, calculate it using
     * the original commission percentage.
     */
    const commissionRate =
      Number(game.commission) || 15;

    const houseEarned = Number(
      game.house_commission ??
      game.commission_earned ??
      game.commissionDeducted ??
      grossPool * (commissionRate / 100)
    );

    if (!previousDaysMap[dateKey]) {
  previousDaysMap[dateKey] = {
    date: dateKey,
    year: gameDate.year,
    month: gameDate.month,
    day: gameDate.day,
    net: 0,
  };
}

    previousDaysMap[dateKey].net +=
      houseEarned;
  });

  const todayKey = historyDate();

const todaySummary = history.summary?.find(
  day => day.date === todayKey
);

const previousDays = history.summary
  ? history.summary
      .filter(day => day.date < todayKey)
      .map(day => {
        const [year, month, dayNumber] =
          day.date.split("-").map(Number);

        return {
          ...day,
          year,
          month,
          day: dayNumber,
        };
      })
  : Object.values(previousDaysMap).sort(
      (a, b) => new Date(b.date) - new Date(a.date)
    );

  /*
   * TODAY NET
   *
   * Same calculation as your original code.
   */
  const todayNet = todaySummary
  ? todaySummary.net
  : todayGames.reduce(
    (total, game) => {
      const cartelasCount = Number(
        game.cards_sold ??
        game.cardsSold ??
        game.soldCartelas?.length ??
        0
      );

      const betAmount =
        Number(game.bet) || 50;

      const grossPool =
        betAmount * cartelasCount;

      const commissionRate =
        Number(game.commission) || 15;

      const houseEarned = Number(
        game.house_commission ??
        game.commission_earned ??
        game.commissionDeducted ??
        grossPool *
          (commissionRate / 100)
      );

      return total + houseEarned;
    },
    0
  );

  return (
    <>
{/* ================= TODAY ================= */}

<div style={styles.tableWrapper}>
  <table style={styles.table}>
    <thead>
      <tr>
        <th style={styles.th}>Date & Time</th>
        <th style={styles.th}>Game ID</th>
        <th style={styles.th}>Cashier</th>
        <th style={styles.th}>Cartelas Sold</th>
        <th style={styles.th}>Total Bet Pool</th>
        <th style={styles.th}>Prize After Commission</th>
        <th style={styles.th}>Extra Amount NET</th>
        <th style={styles.th}>House Commission Earned</th>
      </tr>
    </thead>

    <tbody>
      {todayGames.length > 0 ? (
        <>
          {todayGames
            .slice(0, visibleGameLogsCount)
            .map((game, index) => {
              // CARTELAS SOLD
              const cartelasCount = Number(
                game.cards_sold ??
                game.cardsSold ??
                game.soldCartelas?.length ??
                0
              );

              // TOTAL BET POOL
              const betAmount = Number(game.bet) || 50;
              const grossPool = betAmount * cartelasCount;

              // HOUSE COMMISSION
              const commissionRate =
                Number(game.commission) || 15;

              const houseEarned = Number(
                game.house_commission ??
                game.commission_earned ??
                game.commissionDeducted ??
                grossPool * (commissionRate / 100)
              );

              // PRIZE AFTER COMMISSION
              const prizeAfterCommission = Math.max(
                0,
                grossPool - houseEarned
              );

              // EXTRA AMOUNT NET FOR THIS GAME
              const extraAmountNet =
                prizeAfterCommission > 0
                  ? (10 - (prizeAfterCommission % 10)) % 10
                  : 0;

              // DATE & TIME
              const gameDate =
                game.created_at ||
                game.finished_at ||
                game.started_at ||
                game.date;

              const formattedDate = gameDate
                ? new Date(gameDate).toLocaleString("en-US", {
                    timeZone: "Africa/Addis_Ababa",
                  })
                : "N/A";

              return (
                <tr key={game.game_id || game.id || index}>
                  <td style={styles.td}>{formattedDate}</td>

                  <td style={styles.td}>
                    <strong>#{game.game_id || game.id}</strong>
                  </td>

                  <td style={styles.td}>
                    {game.cashier || game.cashier_id || "System"}
                  </td>

                  <td style={styles.td}>
                    {cartelasCount} Cards
                  </td>

                  <td style={styles.td}>
                    {grossPool.toFixed(2)} ETB
                  </td>

                  {/*ደራሽ ብር/PRIZE */}
                  <td
                    style={{
                      ...styles.td,
                      color: "#fbbf24",
                      fontWeight: "700",
                    }}
                  >
                    {prizeAfterCommission.toFixed(2)} ETB
                  </td>

                  {/*  ፋርዳ/EXTRA amount */}
                  <td
                    style={{
                      ...styles.td,
                      color: colors.accentCyan,
                      fontWeight: "700",
                    }}
                  >
                    {extraAmountNet.toFixed(2)} ETB
                  </td>

                  {/* HOUSE COMMISSION EARNED */}
                  <td
                    style={{
                      ...styles.td,
                      color: colors.accentCyan,
                      fontWeight: "700",
                    }}
                  >
                    {houseEarned.toFixed(2)} ETB
                  </td>
                </tr>
              );
            })}

          {/* ================= TOTALS ROW ================= */}
          <tr>
            {/* Columns 1 to 5 combined */}
            <td
              colSpan={5}
              style={{
                ...styles.td,
                borderTop: "2px solid #2dd4bf",
                textAlign: "right",
                fontWeight: "800",
                color: colors.accentCyan,
              }}
            >
              TOTALS:
            </td>

            {/* Column 6: Empty spacer under Prize After Commission */}
            <td
              style={{
                ...styles.td,
                borderTop: "2px solid #2dd4bf",
              }}
            />

            {/* Column 7: Extra Amount NET Total */}
<td
  style={{
    ...styles.td,
    color: colors.accentCyan,
    fontWeight: "800",
    borderTop: "2px solid #2dd4bf",
    whiteSpace: "nowrap",
  }}
>
  {(
    todaySummary
      ? todaySummary.extra
      : todayGames.reduce((total, game) => {
          const cards = Number(
            game.cards_sold ??
            game.cardsSold ??
            game.soldCartelas?.length ??
            0
          );

          const gross = (Number(game.bet) || 50) * cards;
          const rate = Number(game.commission) || 15;

          const commission = Number(
            game.house_commission ??
            game.commission_earned ??
            game.commissionDeducted ??
            gross * (rate / 100)
          );

          const prize = Math.max(0, gross - commission);
          const extra =
            prize > 0 ? (10 - (prize % 10)) % 10 : 0;

          return total + extra;
        }, 0)
  ).toFixed(2)}{" "}
  ETB
</td>
            {/* Column 8: House Commission NET Total */}
            <td
              style={{
                ...styles.td,
                color: colors.accentCyan,
                fontWeight: "800",
                borderTop: "2px solid #2dd4bf",
                whiteSpace: "nowrap",
              }}
            >
              {todayNet.toFixed(2)} ETB
            </td>
          </tr>
        </>
      ) : (
        <tr>
          <td
            colSpan={8}
            style={{
              ...styles.td,
              textAlign: "center",
            }}
          >
            No games played today.
          </td>
        </tr>
      )}
    </tbody>
  </table>
</div>
         
{/* ================= TODAY LOG BUTTONS ================= */}

<div
  style={{
    display: "flex",
    gap: "10px",
    justifyContent: "center",
    alignItems: "center",
    marginTop: "10px",
    flexWrap: "wrap",
  }}
>
  {(visibleGameLogsCount < todayGames.length ||
    history.hasMore) && (
    <button
      style={styles.showMoreBtn}
      disabled={history.loading}
      onClick={async () => {
        if (visibleGameLogsCount < todayGames.length) {
          setVisibleGameLogsCount(count =>
            Math.min(count + 10, todayGames.length)
          );
        } else {
          await history.loadMore();
          setVisibleGameLogsCount(count => count + 25);
        }
      }}
    >
      {history.loading
        ? "Loading..."
        : "Show More Logs"}
    </button>
  )}

  {visibleGameLogsCount > 5 && (
    <button
      style={styles.showMoreBtn}
      onClick={() => setVisibleGameLogsCount(5)}
    >
      Hide More Logs
    </button>
  )}
</div>

      

      {/* ================= PREVIOUS DAYS ================= */}

      <h3
        style={{
          color: colors.accentSky,
          marginTop: "25px",
          marginBottom: "10px",
        }}
      >
        Previous Days Summary
      </h3>

      <div style={styles.tableWrapper}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>
                Date
              </th>

              <th style={styles.th}>
                Net Profit
              </th>
            </tr>
          </thead>

          <tbody>
            {previousDays.length > 0 ? (
              previousDays
                .slice(
                  0,
                  visibleSummaryDays
                )
.map((day, index) => {
  const isSelected =
    index === 0 &&
    selectedPreviousDay?.date === day.date;

  return (
    <tr
      key={day.date}
     onClick={
  index === 0
    ? async () => {
        if (isSelected) {
          // Click again → close history
          setSelectedPreviousDay(null);
          setSelectedPreviousDayGames([]);
          setVisiblePreviousDayLogs(5);
          return;
        }

        // Open immediately
        setSelectedPreviousDay(day);
        setVisiblePreviousDayLogs(5);

        // Load ONLY this day's games
        await loadPreviousDayGames(day);
      }
    : undefined
}
      style={{
        cursor: index === 0 ? "pointer" : "default",
      }}
    >
      <td
        style={{
          ...styles.td,
          fontWeight: index === 0 ? "800" : "400",
        }}
      >
        {new Date(day.date).toLocaleDateString()}
      </td>

      <td
        style={{
          ...styles.td,
          color: colors.accentCyan,
          fontWeight: "700",
        }}
      >
        {isSelected ? (
          <span style={{ opacity: 0 }}>
            {day.net.toFixed(2)} ETB
          </span>
        ) : (
          <>
            {day.net.toFixed(2)} ETB
          </>
        )}
      </td>
    </tr>
  );
})
            ) : (
              <tr>
                <td
                  colSpan="2"
                  style={{
                    ...styles.td,
                    textAlign:
                      "center",
                  }}
                >
                  No previous day records.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* ================= PREVIOUS DAYS BUTTON ================= */}

      {previousDays.length > 0 && (
        <button
          style={
            styles.showMoreBtn
          }
          onClick={() => {
            if (
              visibleSummaryDays >=
              previousDays.length
            ) {
              setVisibleSummaryDays(
                1
              );
            } else {
              setVisibleSummaryDays(
                previousDays.length
              );
            }
          }}
        >
          {visibleSummaryDays >=
          previousDays.length
            ? "Hide Previous Days"
            : `Show All Previous Days (${previousDays.length})`}
        </button>
      )}
{/* ============================================================
    SELECTED PREVIOUS DAY — DETAILED GAME HISTORY
    ============================================================ */}

{selectedPreviousDay && (
  <div style={{ marginTop: "25px" }}>

    <h3
      style={{
        color: colors.accentSky,
        marginBottom: "10px",
      }}
    >
      Detailed Game History Logs —{" "}
      {new Date(
        selectedPreviousDay.date
      ).toLocaleDateString()}
    </h3>

    <div style={styles.tableWrapper}>
      <table style={styles.table}>
        <thead>
          <tr>
            <th style={styles.th}>Date & Time</th>
            <th style={styles.th}>Game ID</th>
            <th style={styles.th}>Cashier</th>
            <th style={styles.th}>Cartelas Sold</th>
            <th style={styles.th}>Total Bet Pool</th>
            <th style={styles.th}>
              House Commission Earned
            </th>
          </tr>
        </thead>

        <tbody>
         {previousDayError ? (
  <tr>
    <td colSpan={6} style={styles.td}>
      {previousDayError}
      <button
        onClick={() =>
          loadPreviousDayGames(selectedPreviousDay)
        }
      >
        Retry
      </button>
    </td>
  </tr>
) : loadingPreviousDayGames &&
    selectedPreviousDayGames.length === 0 ? (
  <tr>
    <td
      colSpan="6"
      style={{
        ...styles.td,
        textAlign: "center",
        padding: "20px",
      }}
    >
      Loading previous day history...
    </td>
  </tr>
) : selectedPreviousDayGames.length > 0 ? (
            selectedPreviousDayGames
              .slice(0, visiblePreviousDayLogs)
              .map((game, index) => {

                const cartelasCount = Number(
                  game.cards_sold ??
                  game.cardsSold ??
                  game.soldCartelas?.length ??
                  0
                );

                const betAmount =
                  Number(game.bet) || 50;

                const grossPool =
                  betAmount * cartelasCount;

                const commissionRate =
                  Number(game.commission) || 15;

                const houseEarned = Number(
                  game.house_commission ??
                  game.commission_earned ??
                  game.commissionDeducted ??
                  grossPool *
                    (commissionRate / 100)
                );

               const gameDate =
  game.created_at ||
  game.finished_at ||
  game.started_at ||
  game.game_date ||
  game.date;

                const formattedDate =
                  gameDate
                    ? new Date(
                        gameDate
                      ).toLocaleString(
                        "en-US",
                        {
                          timeZone:
                            "Africa/Addis_Ababa",
                        }
                      )
                    : "N/A";

                return (
                  <tr
                    key={
                      game.game_id ||
                      game.id ||
                      index
                    }
                  >
                    <td style={styles.td}>
                      {formattedDate}
                    </td>

                    <td style={styles.td}>
                      <strong>
                        #
                        {game.game_id ||
                          game.id}
                      </strong>
                    </td>

                    <td style={styles.td}>
                      {game.cashier ||
                        game.cashier_id ||
                        "System"}
                    </td>

                    <td style={styles.td}>
                      {cartelasCount} Cards
                    </td>

                    <td style={styles.td}>
                      {grossPool} ETB
                    </td>

                    <td
                      style={{
                        ...styles.td,
                        color:
                          colors.accentCyan,
                        fontWeight: "700",
                      }}
                    >
                      {houseEarned.toFixed(2)} ETB
                    </td>
                  </tr>
                );
              })
          ) : (
            <tr>
              <td
                colSpan="6"
                style={{
                  ...styles.td,
                  textAlign: "center",
                }}
              >
                No games for this day.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>

    {/* SHOW MORE / HIDE MORE */}

    {(visiblePreviousDayLogs < selectedPreviousDayGames.length ||
  previousDayHasMore) && (
  <button
    style={styles.showMoreBtn}
    disabled={loadingPreviousDayGames}
    onClick={() => {
      if (
        visiblePreviousDayLogs <
        selectedPreviousDayGames.length
      ) {
        setVisiblePreviousDayLogs(count =>
          Math.min(
            count + 10,
            selectedPreviousDayGames.length
          )
        );
      } else {
        void loadPreviousDayGames(
          selectedPreviousDay,
          true
        );
      }
    }}
  >
    {loadingPreviousDayGames
      ? "Loading..."
      : "Show More Logs"}
  </button>
)}

{visiblePreviousDayLogs > 5 && (
  <button
    style={styles.showMoreBtn}
    onClick={() => setVisiblePreviousDayLogs(5)}
  >
    Hide More
  </button>
)}
  </div>
)}
    
    </>
  );
})()}
     

      {/* Cashier Passwords and Details Section */}
      <h2 style={{ ...styles.sectionTitle, marginTop: "45px", marginBottom: "15px" }}>Cashier Passwords & Roster</h2>
      
      <form onSubmit={handleCreateCashier} style={{
        display: "flex",
        gap: "12px",
        alignItems: "center",
        marginBottom: "24px",
        flexWrap: "wrap",
        background: "rgba(30, 41, 59, 0.25)",
        padding: "14px 16px",
        borderRadius: "12px",
        border: `1px solid ${colors.cardBorder}`
      }}>
        <input
          type="text"
          value={username}
          placeholder="Username"
          onChange={(e) => setUsername(e.target.value)}
          required
          style={{ padding: "10px 14px", borderRadius: "8px", border: "1px solid rgba(255, 255, 255, 0.08)", background: "rgba(15, 23, 42, 0.6)", color: "#fff", fontSize: "14px", flex: "1", minWidth: "140px", outline: "none" }}
        />

        <input
          type="password"
          value={password}
          placeholder="Password"
          autoComplete="new-password"
          onChange={(e) => setPassword(e.target.value)}
          required
          style={{ padding: "10px 14px", borderRadius: "8px", border: "1px solid rgba(255, 255, 255, 0.08)", background: "rgba(15, 23, 42, 0.6)", color: "#fff", fontSize: "14px", flex: "1", minWidth: "140px", outline: "none" }}
        />

        <input
          type="text"
          value={phone}
          placeholder="Phone (Optional)"
          onChange={(e) => setPhone(e.target.value)}
          style={{ padding: "10px 14px", borderRadius: "8px", border: "1px solid rgba(255, 255, 255, 0.08)", background: "rgba(15, 23, 42, 0.6)", color: "#fff", fontSize: "14px", flex: "1", minWidth: "140px", outline: "none" }}
        />

        <button type="submit" style={{ padding: "10px 20px", background: `linear-gradient(135deg, ${colors.accentBlue}, #0284c7)`, color: "#fff", border: "none", borderRadius: "8px", fontWeight: "600", fontSize: "14px", cursor: "pointer", whiteSpace: "nowrap", boxShadow: "0 4px 12px rgba(14, 165, 233, 0.2)" }}>
          {editingCashierId ? "Update Cashier" : "Create Cashier"}
        </button>

        <button
          type="button"
          onClick={() => {
            setEditingCashierId(null);
            setUsername("");
            setPassword("");
            setPhone("");
          }}
          style={{
            padding: "10px 16px",
            background: "rgba(148, 163, 184, 0.15)",
            color: colors.textMuted,
            border: "1px solid rgba(148, 163, 184, 0.3)",
            borderRadius: "8px",
            fontWeight: "600",
            fontSize: "14px",
            cursor: "pointer",
            whiteSpace: "nowrap",
          }}
        >
          Cancel
        </button>
      </form>

      {/* Roster Table */}
      <div style={styles.tableWrapper}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>Username</th>
              <th style={styles.th}>Password</th>
              <th style={{ ...styles.th, textAlign: "center" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {cashiers.length > 0 ? (
              cashiers.map((cashier, index) => {
                const rowUsername = cashier.username || cashier.name || cashier.cashier_name || "N/A";
                const rowPassword = cashier.password || cashier.plain_password || cashier.pwd || "N/A";

                return (
                  <tr key={index} style={{ backgroundColor: index % 2 === 0 ? "rgba(255, 255, 255, 0.01)" : "transparent" }}>
                    <td style={styles.td}><strong>{rowUsername}</strong></td>
                    <td style={styles.td}>
                      <code style={{ color: colors.accentSky }}>
                        {rowPassword}
                      </code>
                    </td>
                    <td style={{ ...styles.td, textAlign: "center" }}>
                      <button
                        type="button"
                        onClick={() => editCashier(cashier)}
                        style={{
                          padding: "6px 14px",
                          backgroundColor: "rgba(56, 189, 248, 0.15)",
                          color: colors.accentSky,
                          border: "1px solid rgba(56, 189, 248, 0.3)",
                          borderRadius: "8px",
                          fontWeight: "600",
                          cursor: "pointer",
                          marginRight: "8px",
                          fontSize: "13px"
                        }}
                      >
                        Edit
                      </button>
                      <button 
                        type="button" 
                        onClick={async () => {
                          if (window.confirm(`Are you sure you want to delete ${rowUsername}?`)) {
                            try {
                              const res = await fetch(`https://bingo-backend-ccn6.onrender.com/api/users/${cashier.id || rowUsername}`, {
                                method: "DELETE",
                              });
                              if (res.ok) {
                                refreshDashboardData();
                              } else {
                                alert("Failed to delete cashier.");
                              }
                            } catch (err) {
                              console.error(err);
                              alert("Cannot connect to server.");
                            }
                          }
                        }}
                        style={{ padding: "6px 14px", backgroundColor: "rgba(244, 63, 94, 0.15)", color: colors.accentRed, border: "1px solid rgba(244, 63, 94, 0.3)", borderRadius: "8px", fontWeight: "600", cursor: "pointer", fontSize: "13px" }}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan="3" style={{ ...styles.td, textAlign: "center", color: colors.textMuted, padding: "30px" }}>
                  No cashiers tied to this house profile.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* PERFORMANCE SUMMARY SECTION */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "15px", marginTop: "45px", marginBottom: "15px" }}>
        <h2 style={{ ...styles.sectionTitle, marginTop: 0 }}>
          Performance Summary (Select Tab to Filter/Delete)
        </h2>
        <button 
          onClick={handleDeletePeriodData}
          style={styles.deleteBtn}
        >
          🗑️ Delete {selectedPeriod.toUpperCase()} Records
        </button>
      </div>

     

      {/* DAILY PERFORMANCE XY GRAPH COMPONENT */}
      <h2 style={{ ...styles.sectionTitle, marginTop: "45px", marginBottom: "15px" }}>Daily Performance Analytics (XY Plot)</h2>
      <div style={{ ...styles.card, marginBottom: "40px" }}>
        <div style={{ display: "flex", gap: "20px", marginBottom: "20px", fontSize: "13px", flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <div style={{ width: "12px", height: "12px", backgroundColor: colors.accentSky, borderRadius: "50%" }}></div>
            <span style={{ color: colors.textMuted }}>Cartelas Sold Count</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <div style={{ width: "12px", height: "12px", backgroundColor: colors.accentCyan, borderRadius: "50%" }}></div>
            <span style={{ color: colors.textMuted }}>House Commission (ETB)</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <div style={{ width: "12px", height: "12px", backgroundColor: colors.accentPurple, borderRadius: "50%" }}></div>
            <span style={{ color: colors.textMuted }}>Rounds Played</span>
          </div>
        </div>

        {renderXYGraph()}
      </div>
    </div>
  );
}