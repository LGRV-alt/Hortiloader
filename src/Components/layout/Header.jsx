import { useEffect, useRef, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { GrFormNext, GrFormPrevious } from "react-icons/gr";
import { FaBars, FaTimes, FaSearch, FaBell } from "react-icons/fa";
import useAuth from "../../hooks/useAuth";
import LogoTree from "../svg/LogoTree";
import HortiLoaderWordmark from "../svg/HortiLoaderWordmark";
import { getDateWeek, signout } from "../../api/pocketbase";
import {
  useNotificationStore,
  useNewTaskIds,
} from "../../hooks/useNotificationStore";
import pb from "../../api/pbConnect";
import DarkModeToggle from "../DarkmodeToggle";
import { MdToday } from "react-icons/md";
import {
  getCurrentWeek,
  getCurrentWeekYear,
  getWeeksInYear,
} from "../../utilis/dateUtils";
import RealtimeStatus from "../RealtimeStatus";
import TrialIndicator from "../TrialIndicator";
import PendingIndicator from "../PendingIndicator";

export default function Header({
  setChosenWeek,
  setChosenYear,
  setEdit,
  edit,
  setCustomerList,
  selectedCount = 0,
  year,
}) {
  const [week, setWeek] = useState(getDateWeek(new Date()));
  const [menuOpen, setMenuOpen] = useState(false);
  const isAuthenticated = useAuth();

  const user = pb.authStore.record;

  const initLastSeen = useNotificationStore((state) => state.initLastSeen);
  const markAllSeen = useNotificationStore((state) => state.markAllSeen);
  const newTaskIds = useNewTaskIds();
  const newTaskCount = newTaskIds.size;

  useEffect(() => {
    if (user?.id) initLastSeen(user.id);
  }, [user?.id, initLastSeen]);

  // const handleWeekChange = async (num) => {
  //   const clamped = Math.min(Math.max(num, 1), 52);
  //   setWeek(clamped);
  //   setChosenWeek(clamped);
  // };

  const debounceTimer = useRef(null);

  const weeksInYear = getWeeksInYear(year);

  const handleWeekChange = (num) => {
    const clamped = Math.min(Math.max(num, 1), weeksInYear);
    setWeek(clamped); // update UI immediately

    // clear any pending update
    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }

    // schedule the real fetch-trigger after 300ms
    debounceTimer.current = setTimeout(() => {
      setChosenWeek(clamped);
    }, 300);
  };

  const handleYearChange = (e) => {
    const newYear = Number(e.target.value);
    setChosenYear(newYear);

    // e.g. week 53 of 2026 has no equivalent in 2027 - clamp so the board
    // never looks up a week that doesn't exist in daysOfWeek.
    const max = getWeeksInYear(newYear);
    if (week > max) {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
      setWeek(max);
      setChosenWeek(max);
    }
  };

  // Shown only when looking at a different week/year than the current one.
  const currentWeek = getCurrentWeek(new Date());
  const currentWeekYear = getCurrentWeekYear(new Date());
  const isOtherWeek = week !== currentWeek || Number(year) !== currentWeekYear;

  const handleGoToThisWeek = () => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    setWeek(currentWeek);
    setChosenWeek(currentWeek);
    setChosenYear(currentWeekYear);
  };

  function handleMapClick() {
    setEdit((prev) => !prev);
    setMenuOpen(false);
  }

  return (
    <header className="z-50 border-b-2 border-black bg-main dark:bg-darkMain dark:border-darkBorder text-white pr-2 py-1 flex justify-between items-center relative h-full ">
      {/* Left: Logo and Title */}
      <div
        onClick={() => setMenuOpen(false)}
        className="flex items-center gap-2"
      >
        <Link className="lg:hidden" to="/">
          <LogoTree height="60px" width="50px" />
        </Link>
        <Link data-testid="Header" to="/" className="hidden lg:flex pl-1">
          <HortiLoaderWordmark height="32px" />
        </Link>
        {/* Year Selection and Current Week */}
        <div className=" flex-col hidden md:flex pl-3 lg:pl-0 text-sm">
          <div>
            <span className="pr-1">Year</span>
            <select
              value={year}
              onChange={handleYearChange}
              className="bg-transparent appearance-none focus:outline-none focus:bg-white  focus:text-black"
            >
              <option value={2027}>2027</option>
              <option value={2026}>2026</option>
              <option value={2025}>2025</option>
              <option value={0}>2024</option>
            </select>
          </div>
          <p className=" mr-3">Current Week - {getDateWeek(new Date())}</p>
        </div>
      </div>

      {/* Center: Week/Year controls */}
      {edit ? (
        ""
      ) : (
        <div className="absolute left-1/2 transform -translate-x-1/2">
          <div className="flex flex-col justify-center items-center ">
            <div className="flex items-center gap-1 text-xs md:text-xs text-gray-300">
              <RealtimeStatus />
            </div>
            <div className="relative flex items-center gap-1">
              <button
                className="text-2xl hover:text-blue-800 text-blue-500"
                onClick={() => handleWeekChange(week - 1)}
              >
                <GrFormPrevious />
              </button>
              <span>Week</span>
              <select
                value={week}
                onChange={(e) => handleWeekChange(Number(e.target.value))}
                className="bg-transparent appearance-none text-center focus:outline-none focus:bg-white focus:text-black"
              >
                {Array.from({ length: weeksInYear }, (_, i) => i + 1).map(
                  (w) => (
                    <option key={w} value={w}>
                      {w}
                    </option>
                  ),
                )}
              </select>
              <button
                className="text-2xl text-blue-500 hover:text-blue-800"
                onClick={() => handleWeekChange(week + 1)}
              >
                <GrFormNext />
              </button>
              {/* Positioned outside the row so the week controls stay centred */}
              {isOtherWeek && (
                <button
                  type="button"
                  onClick={handleGoToThisWeek}
                  title={`Back to this week (week ${currentWeek})`}
                  aria-label="Back to this week"
                  className="absolute left-full ml-1 flex items-center gap-1 whitespace-nowrap rounded-full border border-blue-400/60 px-2 py-0.5 text-xs text-blue-300 hover:bg-white/10 hover:text-white"
                >
                  <MdToday className="text-sm" />
                  <span className="hidden sm:inline">This week</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Right: Actions */}
      <div className="flex items-center gap-2">
        {isAuthenticated && (
          <>
            {edit ? (
              <div className="flex  gap-2">
                <Link
                  className=""
                  onClick={() => setEdit(!edit)}
                  to="/trolley-mapper"
                >
                  <button className="py-1 px-2 rounded-md hover:outline transition-all duration-300 bg-green-600 text-white flex items-center gap-1.5 whitespace-nowrap">
                    Create Run
                    {/* Running count replaces the per-click "Order Added" toasts */}
                    <span
                      className="min-w-[1.5rem] rounded-full bg-white/25 px-1.5 text-sm font-semibold tabular-nums"
                      aria-label={`${selectedCount} orders selected`}
                    >
                      {selectedCount}
                    </span>
                  </button>
                </Link>
                <button
                  onClick={() => setCustomerList([])}
                  disabled={selectedCount === 0}
                  className="w-auto py-1 px-2 rounded-md  hover:outline transition-all duration-200 bg-orange-600  text-white disabled:opacity-50 disabled:hover:outline-none"
                >
                  Clear Selection
                </button>
                <button
                  onClick={() => setEdit((prev) => !prev)}
                  className="bg-red-600 px-3 py-1 rounded hover:bg-red-700"
                >
                  X
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                {user.role !== "viewer" && !menuOpen && (
                  <>
                    <button
                      onClick={() => setEdit((prev) => !prev)}
                      className="bg-blue-600 px-3 py-1 rounded items-center hover:bg-blue-700 hidden md:flex md:text-sm"
                    >
                      Create Delivery Group
                    </button>

                    <Link to="/create-customer">
                      <button
                        onClick={() => setMenuOpen(false)}
                        className="bg-green-600 px-3 py-1 rounded hover:bg-green-700 hidden md:flex items-center text-sm"
                      >
                        Add Task
                      </button>
                    </Link>
                  </>
                )}
                {/* <div className="hidden md:flex">
                  <DarkModeToggle />
                </div> */}
                <div className="hidden sm:flex">
                  <TrialIndicator />
                  <PendingIndicator />
                </div>
                <button
                  onClick={markAllSeen}
                  title={
                    newTaskCount > 0
                      ? `${newTaskCount} new task${newTaskCount === 1 ? "" : "s"} — click to mark seen`
                      : "No new tasks"
                  }
                  className="relative hover:text-blue-500 flex justify-center items-center"
                >
                  <FaBell fontSize={"1.2rem"} />
                  {newTaskCount > 0 && (
                    <span className="absolute -top-2 -right-2 bg-red-600 text-white text-[10px] leading-none rounded-full min-w-[16px] h-4 px-1 flex items-center justify-center">
                      {newTaskCount > 9 ? "9+" : newTaskCount}
                    </span>
                  )}
                </button>
                <NavLink
                  className={
                    "hover:text-blue-500 flex justify-center items-center "
                  }
                  onClick={() => setMenuOpen(false)}
                  to="/search"
                >
                  <FaSearch fontSize={"1.2rem"} />
                </NavLink>
                <button
                  data-testid="sidebar-button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  className=" text-white hover:text-blue-500 "
                >
                  {menuOpen ? (
                    <FaTimes fontSize="1.5rem" />
                  ) : (
                    <FaBars fontSize="1.5rem" />
                  )}
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {menuOpen && (
        <div
          onClick={() => setMenuOpen((prev) => !prev)}
          className=" opacity-65 fixed w-full left-0 top-0 h-screen z-10 bg-black"
        ></div>
      )}

      {/* Floating Nav Menu (absolute) */}
      {menuOpen && (
        <div className="overflow-auto md:border-l-2 md:text-lg text-xl tracking-tight font-semibold fixed items-end  inset-y-0 right-0  bg-main dark:bg-darkSecondary dark:border-darkBorder  text-white z-50 flex flex-col gap-4 px-3 py-4 w-full md:w-1/6 ">
          <button
            onClick={() => setMenuOpen((prev) => !prev)}
            className="flex justify-end hover:text-red-600  text-white "
          >
            {menuOpen ? (
              <FaTimes fontSize="1.5rem" />
            ) : (
              <FaBars fontSize="1.5rem" />
            )}
          </button>
          <div className="border-t-2 dark:border-darkBorder border-white w-full"></div>
          <div className="sm:hidden flex justify-center">
            <TrialIndicator />
            <PendingIndicator />
          </div>
          <div className="md:pt-10 flex flex-col w-full items-center md:items-center gap-2 md:gap-4 ">
            <NavLink
              to="/"
              onClick={() => setMenuOpen(false)}
              className="hover:text-blue-300"
            >
              Home
            </NavLink>
            <NavLink
              to="/collect"
              onClick={() => setMenuOpen(false)}
              className="hover:text-blue-300"
            >
              Collections
            </NavLink>
            <NavLink
              to="/holding-page"
              onClick={() => setMenuOpen(false)}
              className="hover:text-blue-300"
            >
              Holding Page
            </NavLink>
            <NavLink
              to="/delivery-runs"
              onClick={() => setMenuOpen(false)}
              className="hover:text-blue-300"
            >
              Delivery Runs
            </NavLink>
            <NavLink
              to="/trolley-tracker"
              onClick={() => setMenuOpen(false)}
              className="hover:text-blue-300"
            >
              Trolley Tracker
            </NavLink>
            <NavLink
              to="/label-manager"
              onClick={() => setMenuOpen(false)}
              className="hover:text-blue-300"
            >
              Label Manager
            </NavLink>
            <NavLink
              className={"hover:text-blue-500 flex "}
              onClick={() => setMenuOpen(false)}
              to="/search"
            >
              Search
            </NavLink>
            <NavLink
              to="/settings"
              onClick={() => setMenuOpen(false)}
              className="hover:text-blue-300"
            >
              Settings
            </NavLink>
            <NavLink
              to="/docs"
              onClick={() => setMenuOpen(false)}
              className="hover:text-blue-300"
            >
              Docs
            </NavLink>
            {user.role === "admin" && (
              <NavLink
                to="/logs"
                onClick={() => setMenuOpen(false)}
                className="hover:text-blue-300"
              >
                Admin Logs
              </NavLink>
            )}
            <DarkModeToggle />
            <div className="text-lg flex flex-col gap-2 w-full items-center">
              <Link
                className="w-full flex justify-center"
                to="/create-customer"
              >
                <button
                  onClick={() => setMenuOpen(false)}
                  className="w-1/2  bg-green-600 justify-center px-2 py-1 rounded hover:bg-green-700 flex md:hidden text-white"
                >
                  Add Task
                </button>
              </Link>
              <button
                onClick={() => handleMapClick()}
                className="w-1/2 bg-blue-600 px-2 justify-center py-1 rounded hover:bg-blue-700 flex md:hidden text-white"
              >
                Map
              </button>

              <button
                onClick={signout}
                className="w-1/2 
               bg-red-600 px-2 py-1 rounded hover:bg-red-700 text-white"
              >
                Logout
              </button>
            </div>

            {/* <button
              onClick={signout}
              className="w-1/2 md:mt-32 bg-red-600 px-2 py-1 rounded hover:bg-red-700 text-white"
            >
              Logout
            </button> */}
          </div>
        </div>
      )}
    </header>
  );
}
