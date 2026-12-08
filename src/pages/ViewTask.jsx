/* eslint-disable react/prop-types */
/* eslint-disable no-undef */

import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
// -----------------Maybe add this in later--------------
import Pictures from "../Components/Pictures";
import FileUpload from "../Components/FileUpload";
// ------------------------------------------------------
import toast from "react-hot-toast";
import DanishTrolleyLoader from "../Components/DanishTrolleyLoader";
import pb from "../api/pbConnect";
import { useTaskStore } from "../hooks/useTaskStore";
import { FIELD_LABELS, formatHistoryValue } from "../utilis/taskFields";
import { getCurrentWeekYear, getWeeksInYear } from "../utilis/dateUtils";

// Placeholder bar shown while a value is loading, sized like a short name so
// the line doesn't jump when the real text arrives.
function Skeleton({ className = "w-20" }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block h-[0.9em] align-middle rounded bg-slate-300 dark:bg-slate-600 animate-pulse ${className}`}
    />
  );
}

// Created/updated-by names only come from the background fetch (expand), so
// show a skeleton until then rather than the raw user id.
function UserName({ user, loaded }) {
  if (!loaded) return <Skeleton />;
  return (
    <span className="animate-fade-in">{user?.display_username || "Unknown"}</span>
  );
}

export default function ViewTask() {
  const [isEditing, setIsEditing] = useState(false);
  // Read by the background refresh below, which must not overwrite fields
  // the user has started editing.
  const isEditingRef = useRef(false);
  isEditingRef.current = isEditing;
  const optimisticDeleteTask = useTaskStore((state) => state.deleteTask);
  const optimisticUpdateTask = useTaskStore((state) => state.updateTask);
  const { id } = useParams();
  const navigate = useNavigate();
  // Orders opened from the board are already in the store - start from that
  // copy so the first paint shows the order, not a loading screen.
  const [initialTask] = useState(() =>
    useTaskStore
      .getState()
      .tasks.find((t) => t.id === id && !t._optimistic),
  );
  const [userName, setUserName] = useState("");
  const [user, setUser] = useState(pb.authStore.record);
  const [isSaving, setIsSaving] = useState(false);
  const [loading, setLoading] = useState(!initialTask);

  // --------------------Form Data---------------------------
  const [title, setTitle] = useState(initialTask?.title ?? "");
  const [day, setDay] = useState(initialTask?.day ?? "");
  const [postcode, setPostcode] = useState(initialTask?.postcode ?? "");
  const [orderNumber, setOrderNumber] = useState(initialTask?.orderNumber ?? "");
  const [customerType, setCustomerType] = useState(initialTask?.customerType ?? "");
  const [other, setOther] = useState(initialTask?.other ?? "");
  const [weekNumber, setWeekNumber] = useState(initialTask?.weekNumber ?? "");
  const [orderInfo, setOrderInfo] = useState(initialTask?.orderInfo ?? "");
  const [status, setStatus] = useState(initialTask?.status ?? "");
  const [year, setYear] = useState(initialTask?.year ?? "");
  const [trollies, setTrollies] = useState(initialTask?.trollies ?? "");
  const [extras, setExtras] = useState(initialTask?.extras ?? "");
  const [taskDetail, setTaskDetail] = useState(initialTask ?? null);
  // True once the background fetch (with created/updated-by names) settles.
  const [detailsLoaded, setDetailsLoaded] = useState(false);
  const weekNumbers = Array.from(
    { length: getWeeksInYear(year === "" ? getCurrentWeekYear(new Date()) : year) },
    (_, i) => i + 1,
  );

  // --------------------Delete modal----------------------------
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [savingState, setSavingState] = useState("Save");
  const [pictures, setPictures] = useState([]);

  // --------------------Change history----------------------------
  const [history, setHistory] = useState([]);
  const [historyFetched, setHistoryFetched] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const loadHistory = async () => {
    if (historyFetched) {
      setShowHistory((prev) => !prev);
      return;
    }
    setHistoryLoading(true);
    try {
      const records = await pb.collection("task_history").getFullList({
        filter: `task="${id}"`,
        sort: "-created",
        expand: "changed_by",
      });
      setHistory(records);
      setHistoryFetched(true);
      setShowHistory(true);
    } catch (err) {
      console.error("Could not load task history:", err);
      toast.error("Could not load task history.");
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    const fillForm = (task) => {
      setTitle(task.title ?? "");
      setDay(task.day ?? "");
      setPostcode(task.postcode ?? "");
      setOrderNumber(task.orderNumber ?? "");
      setCustomerType(task.customerType ?? "");
      setOther(task.other ?? "");
      setWeekNumber(task.weekNumber ?? "");
      setOrderInfo(task.orderInfo ?? "");
      setStatus(task.status ?? "");
      setYear(task.year ?? "");
      setTrollies(task.trollies ?? "");
      setExtras(task.extras ?? "");
    };

    // Orders opened from the board are already loaded (and kept current by
    // realtime) - show them instantly. Orders from Search/Holding/another
    // week aren't, so those still wait on the fetch below.
    const known = useTaskStore
      .getState()
      .tasks.find((t) => t.id === id && !t._optimistic);
    setDetailsLoaded(false);
    if (known) {
      setTaskDetail(known);
      fillForm(known);
      setLoading(false);
    } else {
      setLoading(true);
    }

    // Always fetch: it brings the created/updated-by names (expand) and
    // confirms the latest values. Quietly in the background when we already
    // showed the order.
    pb.collection("tasks")
      .getOne(id, { expand: "created_by,updated_by" })
      .then((task) => {
        if (cancelled) return;
        setTaskDetail(task);
        setDetailsLoaded(true);
        if (!isEditingRef.current) fillForm(task);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled || err?.isAbort) return;
        console.error("Could not load task:", err);
        setDetailsLoaded(true);
        if (!known) toast.error("Could not load task.");
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    const updateUser = () => setUser(pb.authStore.record);
    updateUser();
    return pb.authStore.onChange(updateUser);
  }, []);

  useEffect(() => {
    const updateUserName = () => {
      setUserName(pb.authStore.record?.display_username?.toLowerCase() || "");
    };
    updateUserName();

    // Listen for changes and get unsubscribe function
    const unsubscribe = pb.authStore.onChange(updateUserName);

    // Cleanup
    return unsubscribe;
  }, []);

  const handleSubmit = async () => {
    if (!title) {
      toast.error("Task needs a title");
      return;
    }
    setIsSaving(true);
    setSavingState("Saving...");
    try {
      await optimisticUpdateTask(id, {
        title,
        other,
        weekNumber,
        day,
        postcode,
        orderNumber,
        customerType,
        orderInfo,
        status,
        year,
        trollies,
        extras,
        updated_by: user.id,
      });
      setSavingState("Save");
      toast.success("Order updated successfully!");
      // useTaskStore.getState().startPolling();
      navigate(-1);
    } catch (err) {
      console.error("Error updating task:", err);
      toast.error("Something went wrong while saving.");
      setSavingState("Save");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (deletePassword.toLowerCase() !== userName) {
      toast.error("Incorrect username.");
      return;
    }

    try {
      await optimisticDeleteTask(id);
      toast.success("Task deleted.");
      navigate(-1);
    } catch (err) {
      toast.error("Failed to delete task.");
      console.error(err);
    } finally {
      setShowDeleteModal(false);
      setDeletePassword("");
    }
  };

  const chip = {
    new: "bg-red-300 text-red-800 border-red-200",
    working: "bg-yellow-400 text-yellow-800 border-yellow-200",
    loaded: "bg-blue-100 text-blue-800 border-blue-200",
    pulled: "bg-emerald-100 text-emerald-800 border-emerald-200",
    missed: "bg-purple-100 text-purple-800 border-purple-200",
  };

  return (
    <div className=" p-2 md:p-6 dark:bg-darkMain bg-[#ffffff] h-full grid md:grid-cols-[2fr_1fr] gap-4 text-sm md:text-lg  ">
      {/* ----------------Load Spinner --------------- */}
      {loading && (
        <div className="absolute inset-0 dark:bg-darkMain bg-white z-50 pt-20 flex flex-col items-center justify-center pointer-events-auto">
          <h2 className="text-xl font-bold mb-8">Fetching Task...</h2>
          <div className="relative w-full h-full overflow-hidden">
            <div className="absolute left-0  -translate-y-1/2">
              <DanishTrolleyLoader />
            </div>
          </div>
        </div>
      )}

      {/* ------------Task---------------- */}
      <div className=" grid grid-rows-[2fr_3fr_1fr] border-[3px] overflow-hidden border-darkBorder h-full  rounded-2xl text-xs md:text-lg shadow-lg dark:shadow-darkSecondary shadow-gray-400  dark:bg-darkSecondary bg-white ">
        {/* ------ HEADER ------ */}
        <div className="grid grid-cols-[2fr_1fr] p-4  dark:bg-darkMain bg-regal-blue border-b-[3px] border-darkBorder text-white ">
          {/* ---------------------left side of the card header-------------------------- */}
          <div className="w-full flex flex-col ">
            {/* Title */}
            <input
              readOnly={!isEditing}
              className={`bg-transparent capitalize truncate w-full text-sm md:text-2xl font-semibold tracking-tighter ${
                isEditing
                  ? "border-b-2  border-black focus:border-secondary-colour focus:outline-none dark:border-white dark:focus:border-secondary-colour"
                  : "border-none pointer-events-none"
              }`}
              type="text"
              placeholder="Customer Name"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />

            {/* Postcode */}
            <input
              readOnly={!isEditing}
              className={`bg-transparent truncate  uppercase w-1/2 ${
                isEditing
                  ? "border-b-2 border-black focus:border-secondary-colour focus:outline-none dark:border-white dark:focus:border-secondary-colour"
                  : "border-none pointer-events-none"
              }`}
              type="text"
              placeholder="Postcode"
              onChange={(e) => setPostcode(e.target.value)}
              value={postcode}
              required
            />

            {/* Order Number */}
            <div className="flex items-center gap-2">
              {/* <p>Order Number - </p> */}
              <input
                readOnly={!isEditing}
                className={`bg-transparent truncate w-1/2  ${
                  isEditing
                    ? "border-b-2 border-black focus:border-secondary-colour focus:outline-none dark:border-white dark:focus:border-secondary-colour"
                    : "border-none pointer-events-none"
                }`}
                placeholder="Order No."
                onChange={(e) => setOrderNumber(e.target.value)}
                value={orderNumber}
                required
              />
            </div>

            {/* Customer Type */}
            <select
              readOnly={!isEditing}
              className={`bg-transparent truncate w-1/2 appearance-none focus-within:text-black ${
                isEditing
                  ? "cursor-pointer border-b-2 border-black focus:border-secondary-colour focus:outline-none dark:border-white dark:focus:border-secondary-colour dark:focus:bg-darkMain dark:focus-within:text-white"
                  : "border-none pointer-events-none"
              }`}
              name="customerType"
              id="customerType"
              onChange={(e) => setCustomerType(e.target.value)}
              value={customerType}
            >
              <option value=" " disabled>
                Customer Type
              </option>
              <option value="wholesale">Wholesale</option>
              <option value="retail">Retail</option>
              <option value="missed">Missed</option>
              <option value="other">Other</option>
            </select>
          </div>
          {/* --------------------right side of the card header------------------------- */}
          <div className="flex flex-col justify-between items-end text-xs md:text-lg gap-2">
            {/* -----data fingerprint----- */}
            <div className="md:text-sm">
              <p className="capitalize">
                Created on:{" "}
                {taskDetail?.created
                  .split(" ")[0]
                  .split("-")
                  .reverse()
                  .join("-")}
              </p>
              <p className="capitalize">
                Created by:{" "}
                <UserName
                  user={taskDetail?.expand?.created_by}
                  loaded={detailsLoaded}
                />
              </p>
              <p className="capitalize">
                Updated by:{" "}
                <UserName
                  user={taskDetail?.expand?.updated_by}
                  loaded={detailsLoaded}
                />
              </p>
            </div>
            <div className=" font-semibold  flex gap-2 text-xs md:text-lg">
              <div className="flex flex-col justify-end items-end ">
                <select
                  readOnly={!isEditing}
                  className={`bg-transparent capitalize appearance-none focus-within:text-black text-end ${
                    isEditing
                      ? "  appearance-auto cursor-pointer dark:border-white dark:focus:border-secondary-colour dark:focus:bg-darkMain dark:focus-within:text-white "
                      : "border-none pointer-events-none"
                  }`}
                  name="boardType"
                  id="boardType"
                  value={other}
                  onChange={(e) => setOther(e.target.value)}
                >
                  <option disabled>Type</option>
                  <option value="none">Whiteboard</option>
                  <option value="holding">Holding</option>
                  <option value="collect">Collect</option>
                </select>
                <div className="flex gap-2 ">
                  {/* Weekday */}
                  <select
                    readOnly={!isEditing}
                    className={`bg-transparent capitalize appearance-none text-end focus-within:text-black ${
                      isEditing
                        ? "appearance-auto cursor-pointer dark:focus:bg-darkMain dark:focus-within:text-white "
                        : "border-none pointer-events-none"
                    }`}
                    name="day"
                    id="day"
                    onChange={(e) => setDay(e.target.value)}
                    value={day}
                  >
                    <option disabled>Day</option>
                    <option value="monday">Monday</option>
                    <option value="tuesday">Tuesday</option>
                    <option value="wednesday">Wednesday</option>
                    <option value="thursday">Thursday</option>
                    <option value="friday">Friday</option>
                    <option value="saturday">Saturday</option>
                    <option value="sunday">Sunday</option>
                  </select>

                  {/* Week */}
                  <div className="flex gap-1">
                    <p className="text-end">Week</p>
                    <select
                      value={weekNumber}
                      readOnly={!isEditing}
                      className={`bg-transparent capitalize appearance-none focus-within:text-black ${
                        isEditing
                          ? " appearance-auto cursor-pointer dark:focus:bg-darkMain dark:focus-within:text-white "
                          : "border-none pointer-events-none"
                      }`}
                      onChange={(e) => setWeekNumber(e.target.value)}
                      name=""
                      id=""
                    >
                      {weekNumbers.map((w) => (
                        <option key={w} value={w}>
                          {w}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Year */}
                  <select
                    value={year}
                    readOnly={!isEditing}
                    className={`bg-transparent capitalize appearance-none ${
                      isEditing
                        ? " focus-within:text-black appearance-auto cursor-pointer dark:focus:bg-darkMain dark:focus-within:text-white "
                        : "border-none pointer-events-none"
                    }`}
                    onChange={(e) => setYear(e.target.value)}
                    name=""
                    id=""
                  >
                    <option value="0">2024</option>
                    <option value="2025">2025</option>
                    <option value="2026">2026</option>
                    <option value="2027">2027</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        </div>
        {/* ----- Main Body ------ */}
        <div className="md:grid flex h-1/2 flex-col md:grid-rows-1 md:grid-cols-2 pt-2 md:pt-10 px-2">
          <div className="text-center gap-1 flex flex-col justify-start w-full ">
            <h5 className=" md:text-lg tracking-wide font-bold underline">
              ORDER STATUS
            </h5>
            <span
              className={`hover:bg-white hover:text-black font-semibold text-sm md:text-base w-auto self-center px-10 py-1 rounded-full border ${
                chip[status] || chip.new
              }`}
            >
              <select
                value={status === "" ? "New" : status}
                className="cursor-pointer bg-transparent text-center outline-none focus-within:text-black  "
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="new">New</option>
                <option value="working">Working</option>
                <option value="missed">Query</option>
                <option value="pulled">Pulled</option>
                <option value="loaded">Loaded</option>
              </select>
            </span>

            {/* ------trolley count----- */}
            <div className="flex items-center justify-center text-green-500 font-semibold text-sm md:text-lg ">
              <input
                className={`bg-transparent w-6 text-center   focus:outline-none"}`}
                type="text"
                placeholder="0"
                onChange={(e) => setTrollies(e.target.value)}
                value={trollies}
                required
              />
              <p className="">Trollies</p>
            </div>

            {/* -----extra items----- */}
            <div className=" text-green-500 font-semibold  text-sm md:text-lg md:h-full ">
              <textarea
                className={`bg-transparent w-2/3 h-4/5 text-center capitalize resize-none "}`}
                type="text"
                placeholder="Extra Items"
                onChange={(e) => setExtras(e.target.value)}
                value={extras}
                required
              />
            </div>
          </div>
          <div className="w-full md:h-full flex-col items-center flex">
            {/* <h3 className="pb-2  font-medium  ">Additional Info</h3> */}
            <textarea
              // readOnly={!isEditing}
              className="p-2 w-4/5 md:h-full text-center  bg-transparent focus:border-2  focus:outline-none placeholder:text-gray-400 resize-none appearance-none"
              type="text"
              placeholder="Task information"
              onChange={(e) => setOrderInfo(e.target.value)}
              value={orderInfo}
              required
            />
          </div>
        </div>

        <div className="">
          {user.role !== "viewer" && (
            <div className="w-full flex flex-col justify-center items-center">
              <span className="border-gray-400 border-t-2 w-4/5 h-2"></span>
              <div className="grid grid-cols-3 w-full  px-5  pt-2 md:gap-8 gap-2 ">
                <button
                  className="bg-gray-300 dark:bg-darkBorder rounded-md font-semibold px-4 py-2 transition-all hover:outline"
                  onClick={() => setIsEditing(!isEditing)}
                >
                  Edit
                </button>
                <button
                  className="bg-blue-500 py-2 px-4 font-semibold rounded-md text-white hover:text-white  transition-all hover:outline"
                  onClick={handleSubmit}
                >
                  <p>{savingState}</p>
                </button>
                {(user?.role === "admin" || user?.role === "super-user") && (
                  <button
                    className="bg-red-500 rounded-md font-semibold text-white px-4 py-2 transition-all hover:outline"
                    onClick={() => setShowDeleteModal(true)}
                  >
                    <p>Delete</p>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ------Picture/File Upload + Change History-------- */}
      <div className="flex flex-col gap-4 h-full">
        {user.role !== "viewer" && (
          <div className="shadow-lg shadow-gray-400 h-1/3 rounded-2xl border-[3px] border-darkBorder overflow-hidden dark:shadow-darkSecondary dark:bg-darkSecondary bg-white">
            <div className="w-full">
              <FileUpload taskID={id} onUpload={setPictures} />
              <Pictures
                taskID={id}
                pictures={pictures}
                setPictures={setPictures}
              />
            </div>
          </div>
        )}

        <div className="shadow-lg shadow-gray-400 rounded-2xl border-[3px] border-darkBorder overflow-hidden dark:shadow-darkSecondary dark:bg-darkSecondary bg-white flex flex-col">
          <button
            onClick={loadHistory}
            className="w-full flex justify-between items-center px-4 py-3 font-semibold dark:bg-darkMain bg-regal-blue text-white"
          >
            <span>History</span>
            <span>
              {historyLoading ? "Loading..." : showHistory ? "▲" : "▼"}
            </span>
          </button>
          {showHistory && (
            <div className="overflow-y-auto max-h-96 p-3 flex flex-col gap-3 text-xs md:text-sm">
              {history.length === 0 ? (
                <p className="text-gray-500 italic">No changes recorded yet.</p>
              ) : (
                history.map((entry) => (
                  <div
                    key={entry.id}
                    className="border-b border-gray-300 dark:border-darkBorder pb-2 last:border-none"
                  >
                    <p className="font-semibold">
                      {entry.expand?.changed_by?.display_username || "Unknown"}{" "}
                      <span className="font-normal text-gray-500">
                        {new Date(entry.created).toLocaleString([], {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </span>
                    </p>
                    <ul className="list-disc list-inside">
                      {Object.entries(entry.changes || {}).map(
                        ([field, { from, to }]) => (
                          <li key={field}>
                            <span className="font-bold">
                              {FIELD_LABELS[field] || field}:{" "}
                            </span>
                            <span className="text-red-500">
                              {formatHistoryValue(from)}
                            </span>{" "}
                            →{" "}
                            <span className="text-green-500">
                              {formatHistoryValue(to)}
                            </span>
                          </li>
                        ),
                      )}
                    </ul>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 bg-black bg-opacity-50 flex items-center justify-center">
          <div className="bg-white p-6 rounded-md shadow-lg w-full max-w-md">
            <h2 className="text-xl font-semibold mb-4 text-red-600">
              Confirm Delete
            </h2>
            <p className="mb-2 text-black">
              Enter username to delete this task:{" "}
              <span className="font-bold">{userName}</span>
            </p>
            <input
              type="text"
              className="w-full border px-3 py-2 mb-4 rounded text-black"
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
            />
            <div className="flex justify-center space-x-2">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="bg-gray-300 hover:bg-gray-400 text-black px-4 py-2 rounded"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete()}
                className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
