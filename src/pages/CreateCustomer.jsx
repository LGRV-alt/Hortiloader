import { useState } from "react";
import { getDateWeek } from "../api/pocketbase";
import { useNavigate } from "react-router-dom";
import { useTaskStore } from "../hooks/useTaskStore";
import pb from "../api/pbConnect";
import toast from "react-hot-toast";
import { getCurrentWeekYear, getWeeksInYear } from "../utilis/dateUtils";

export default function CreateCustomer() {
  const user = pb.authStore.record;
  const currentWeek = getDateWeek(new Date());
  const currentWeekYear = getCurrentWeekYear(new Date());
  const navigate = useNavigate();
  const createTask = useTaskStore((state) => state.createTask);
  const [saving, setSaving] = useState(false);

  // -----------Form Data-----------------------
  const [title, setTitle] = useState("");
  const [day, setDay] = useState("monday");
  const [postcode, setPostcode] = useState("");
  const [orderNumber, setOrderNumber] = useState("");
  const [customerType, setCustomerType] = useState("wholesale");
  const [other, setOther] = useState("none");
  const [weekNumber, setWeekNumber] = useState(currentWeek);
  const [orderInfo, setOrderInfo] = useState("");
  const [year, setYear] = useState(currentWeekYear);

  const handleSubmit = async () => {
    if (user.role === "viewer") {
      toast.error("Viewer cant create order");
      return;
    }

    if (!title) {
      toast.error("Order needs a customer name");
      return;
    }
    try {
      setSaving(true);
      await createTask({
        title,
        day,
        postcode,
        orderNumber,
        customerType,
        other,
        weekNumber,
        orderInfo,
        status: null,
        year,
        user: user.id,
        org: user.organization,
        created_by: user.id,
        updated_by: user.id,
      });
      setSaving(false);
      toast.success("Order Created");
      navigate(-1);
    } catch (err) {
      setSaving(false);
      toast.error("Failed to create task:", err);
      toast.error("Failed to create task. Please try again.");
    }
  };
  return (
    <div className="h-full w-full flex justify-center bg-slate-100 dark:bg-darkMain  md:p-5 p-4">
      <div
        className="relative w-full max-w-3xl rounded-2xl bg-white dark:bg-darkSecondary
  shadow-[0_20px_40px_rgba(15,23,42,0.12)]
  border-[3px] dark:border-darkBorder border-slate-200 overflow-hidden"
      >
        <div
          className="absolute left-0 top-0 h-full w-4
  bg-gradient-to-b from-blue-500 to-blue-700 dark:from-slate-600 dark:to-slate-900"
        />
        <div className=" text-slate-900 dark:text-white flex flex-col h-full items-center justify-center md:justify-start relative px-8 py-3">
          <div className="gap-1 md:gap-3 flex-col w-full md:w-2/3 flex ">
            <h2 className="tracking-tight text-2xl font-bold  dark:text-white text-center">
              Create Order
            </h2>
            <div className="mx-auto h-[2px] w-full bg-blue-500/40 dark:bg-slate-600" />
            <label className="block text-sm font-medium  mb-1">
              Customer Name
              <input
                onChange={(e) => setTitle(e.target.value.toLowerCase())}
                className="w-full rounded-lg border dark:bg-slate-800 dark:border-darkBorder border-slate-300
              px-4 py-2.5 
              focus:outline-none focus:ring-2 focus:ring-blue-500
              focus:border-blue-500 transition"
              />
            </label>
            <label className="block text-sm font-medium  mb-1">
              Postcode
              <input
                onChange={(e) => setPostcode(e.target.value)}
                className="w-full rounded-lg dark:bg-slate-800 dark:border-darkBorder border border-slate-300
              px-4 py-2.5 
              focus:outline-none focus:ring-2 focus:ring-blue-500
              focus:border-blue-500 transition"
              />
            </label>
            <label className="block text-sm  font-medium mb-1">
              Order Number
              <input
                onChange={(e) => setOrderNumber(e.target.value)}
                className="w-full rounded-lg dark:bg-slate-800 dark:border-darkBorder border border-slate-300
              px-4 py-2.5 
              focus:outline-none focus:ring-2 focus:ring-blue-500
              focus:border-blue-500 transition"
              />
            </label>
            <div className="grid grid-cols-2 gap-4">
              <select
                className="text-center focus:text-black bg-transparent text-input text-sm md:text-base border-b-2 focus:outline-none border-slate-300 focus:border-[#2563EB] placeholder:text-gray-400 dark:focus:bg-darkSecondary dark:focus-within:text-white cursor-pointer "
                name="customerType"
                id="customerType"
                onChange={(e) => setCustomerType(e.target.value)}
              >
                <option value="" disabled>
                  Customer Type
                </option>
                <option value="wholesale">Wholesale</option>
                <option value="retail">Retail</option>
                <option value="missed">Missed</option>
                <option value="other">Other</option>
              </select>

              <select
                className="focus:text-black text-center bg-transparent text-input text-sm md:text-base border-b-2 focus:outline-none border-slate-300 focus:border-[#2563EB] dark:focus:bg-darkSecondary dark:focus-within:text-white cursor-pointer"
                name="day"
                id="boardPage"
                onChange={(e) => setOther(e.target.value)}
              >
                <option value="" disabled>
                  Type
                </option>
                <option value="none">Whiteboard</option>
                <option value="holding">Holding</option>
                <option value="collect">Collect</option>
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select
                className=" focus:text-black text-center bg-transparent text-input text-sm md:text-base border-b-2 focus:outline-none border-slate-300 focus:border-[#2563EB] placeholder:text-gray-400 dark:focus:bg-darkSecondary dark:focus-within:text-white cursor-pointer"
                name="day"
                id="day"
                onChange={(e) => setDay(e.target.value)}
              >
                <option value="" disabled>
                  Day Required
                </option>
                <option value="monday">Monday</option>
                <option value="tuesday">Tuesday</option>
                <option value="wednesday">Wednesday</option>
                <option value="thursday">Thursday</option>
                <option value="friday">Friday</option>
                <option value="saturday">Saturday</option>
                <option value="sunday">Sunday</option>
              </select>

              <input
                className="focus:text-black text-center w-auto bg-transparent text-input text-sm md:text-base border-b-2 focus:outline-none border-slate-300 focus:border-[#2563EB] placeholder:text-gray-400 dark:focus:bg-darkSecondary dark:focus-within:text-white cursor-pointer"
                type="number"
                // Past weeks are only blocked for the current year - next
                // year's early weeks have lower numbers than this week.
                min={Number(year) === currentWeekYear ? currentWeek : 1}
                max={getWeeksInYear(year)}
                placeholder="Week"
                onChange={(e) => setWeekNumber(e.target.value)}
                required
              />
              <select
                className="focus:text-black text-center bg-transparent text-input text-sm md:text-base border-b-2 focus:outline-none border-slate-300 focus:border-[#2563EB] placeholder:text-gray-400 dark:focus:bg-darkSecondary dark:focus-within:text-white cursor-pointer"
                name="day"
                id="yearSelector"
                value={year}
                onChange={(e) => setYear(e.target.value)}
              >
                <option value="" disabled>
                  Type
                </option>
                <option value="2027">2027</option>
                <option value="2026">2026</option>
                <option value="2025">2025</option>
                <option value="0">2024</option>
              </select>
            </div>
          </div>
          <div className="h-full md:w-3/4 w-full mt-2 flex flex-col items-center ">
            <div className="bg-[#d5ecff] dark:bg-darkBorder w-full rounded-t-3xl border-2">
              <p className=" p-2">Additional Info</p>
            </div>
            <textarea
              className="text-sm md:text-base border-t-0 border-2 rounded-b-3xl p-2 w-full h-full text-center bg-transparent focus:outline-none placeholder:text-gray-400 dark:focus:bg-darkSecondary dark:focus-within:text-white cursor-pointer"
              type="text"
              placeholder="Issues/Load information"
              onChange={(e) => setOrderInfo(e.target.value)}
              value={orderInfo}
              required
            />
          </div>
          <button
            onClick={handleSubmit}
            disabled={saving}
            className="mt-4 md:w-1/3 w-1/2 rounded-xl py-2 text-white text-base font-medium
  bg-gradient-to-b from-blue-500 to-blue-700
 
  hover:from-blue-600 hover:to-blue-800
  hover:-translate-y-[1px]
  active:translate-y-0
  transition"
          >
            <div>
              <p> {saving ? "Saving..." : "Save"}</p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
