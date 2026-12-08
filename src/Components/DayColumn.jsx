/* eslint-disable react/prop-types */

// -----------------Icons------------------------
import { FaSearchPlus } from "react-icons/fa";
import { IoCheckmarkSharp } from "react-icons/io5";
import { FaExclamation } from "react-icons/fa";
import { TiSpanner } from "react-icons/ti";
import { MdOutlineQuestionMark } from "react-icons/md";
import { BiCheckDouble } from "react-icons/bi";

import { NavLink } from "react-router-dom";
import { Link } from "react-router-dom";
import { Tooltip } from "react-tooltip";
import Skeleton from "./Skeleton";
import { useTaskStore } from "../hooks/useTaskStore";
import {
  NEW_ORDER_BG,
  STATUS_ICON,
  orderTextClass,
} from "../utilis/orderColours";
import { isToday } from "../utilis/dateUtils";

// Varied widths so the placeholder looks like a column of order names.
const SKELETON_ROW_WIDTHS = ["w-3/4", "w-2/3", "w-4/5", "w-1/2"];

// eslint-disable-next-line react/prop-types
export default function DayColumn({
  arr,
  day,
  route,
  numberOfDay,
  chosenWeek,
  chosenYear,
  edit,
  setCustomerList,
  customerList,
  newTaskIds,
}) {
  // Selection count is shown on the header's Create Run button, so no toast
  // per click.
  const handleCustomerList = (id) => {
    setCustomerList((prevSelected) =>
      prevSelected.includes(id)
        ? prevSelected.filter((itemId) => itemId !== id)
        : [...prevSelected, id],
    );
  };

  // A non-silent fetch (first visit to a week) is in progress.
  const loading = useTaskStore((s) => s.loading);

  // ----------------------Order Colour----------------------------
  // Colours are defined centrally in src/utilis/orderColours.js
  const getCustomerTextColor = orderTextClass;
  const today = isToday(day, chosenWeek, chosenYear);

  // -----------------------Order Symbol----------------------------
  const getStatusIcon = (status) => {
    switch (status) {
      case "pulled":
        return (
          <IoCheckmarkSharp className={STATUS_ICON.pulled} fontSize="1.5em" />
        );
      case "loaded":
        return (
          <BiCheckDouble className={STATUS_ICON.loaded} fontSize="1.5em" />
        );
      case "working":
        return <TiSpanner className={STATUS_ICON.working} fontSize="1.5em" />;
      case "missed":
        return (
          <MdOutlineQuestionMark
            className={STATUS_ICON.missed}
            fontSize="1.5em"
          />
        );
      default:
        return <FaExclamation className={STATUS_ICON.new} fontSize="1em" />;
    }
  };

  return (
    <>
      {/* Whole column */}
      <div
        className={`${
          today
            ? "bg-today"
            : "bg-slate-300 dark:bg-darkSecondary"
        } dark:border-darkBorder flex flex-col justify-start items-center border-b-2  md:border-b-2 border-black text-base min-h-16`}
        aria-current={today ? "date" : undefined}
      >
        <div className="flex items-center gap-2 pt-2">
          {/* Title of column */}
          <h5 className="font-bold">{day}</h5>
          <p className="font-bold"> {numberOfDay}</p>
          <NavLink
            to={`weekday/${chosenYear}/${chosenWeek}/${day}/${numberOfDay}`}
          >
            <FaSearchPlus />
          </NavLink>
          {today && (
            <span className="rounded-full bg-today-accent px-2 text-[0.65rem] font-semibold uppercase tracking-wide text-white dark:text-darkMain">
              Today
            </span>
          )}
        </div>
        <p className="w-full text-center truncate text-sm px-1 capitalize">
          {route}
        </p>
      </div>

      {/* Placeholder rows while an unseen week loads */}
      {loading &&
        SKELETON_ROW_WIDTHS.map((width, i) => (
          <div key={i} className="flex items-center justify-between p-1.5">
            <Skeleton className={width} />
            <Skeleton className="w-4 mr-1.5" />
          </div>
        ))}

      {/* Data in the column */}
      {!loading &&
        arr.map((record) => {
        const isNew = newTaskIds?.has(record.id);
        return (
          <div
            className={`flex justify-between items-center  text-[0.8rem] ${
              isNew ? NEW_ORDER_BG : ""
            }`}
            key={record.id}
          >
            <div
              className={`${
                !edit && " hover:bg-slate-300 dark:hover:bg-slate-900 "
              } p-1 flex justify-between w-full  hover:border-black  transition-all`}
            >
              {/* {isNew && (
                <span
                  className="w-2 h-2 rounded-full bg-red-500 self-center mr-1 shrink-0"
                  title="New task"
                />
              )} */}
              {edit ? (
                <a
                  className={`p-1 border-2 rounded cursor-pointer transition ${
                    customerList.includes(record.id)
                      ? "border-blue-600 dark:border-blue-600 hover:border-red-500 dark:hover:border-red-500"
                      : "border-black dark:border-white bg-white dark:bg-darkMain hover:border-black dark:hover:border-blue-600"
                  }`}
                  data-tooltip-id={`my-tooltip-${record.id}`}
                  data-tooltip-content={record.orderInfo}
                  onClick={() => handleCustomerList(record.id)}
                >
                  <Tooltip
                    style={{
                      maxWidth: "320px", // or "400px", "450px" etc.
                      whiteSpace: "pre-wrap", // allows wrapping
                      wordBreak: "break-word",
                      textAlign: "left",
                    }}
                    id={`my-tooltip-${record.id}`}
                  />
                  <div className="flex capitalize">
                    <p className={getCustomerTextColor(record)}>
                      {record.title.toLowerCase()}{" "}
                      {record.postcode.toUpperCase()} {record.orderNumber || ""}
                    </p>
                  </div>
                </a>
              ) : (
                <Link
                  to={`/view/${record.id}`}
                  data-tooltip-id={`my-tooltip-${record.id}`}
                  data-tooltip-content={record.orderInfo}
                >
                  <Tooltip
                    style={{
                      maxWidth: "320px",
                      whiteSpace: "pre-wrap",
                      wordBreak: "break-word",
                      textAlign: "left",
                    }}
                    id={`my-tooltip-${record.id}`}
                  />
                  <div className="flex capitalize ">
                    <p className={getCustomerTextColor(record)}>
                      {record.title.toLowerCase()}{" "}
                      {record.postcode.toUpperCase()} {record.orderNumber || ""}
                    </p>
                  </div>
                </Link>
              )}
              {edit ? (
                ""
              ) : (
                <Link
                  className="flex justify-end items-center"
                  to={`/view/${record.id}`}
                >
                  <div className="flex justify-center items-center min-w-7">
                    {getStatusIcon(record.status)}
                  </div>
                </Link>
              )}
            </div>
          </div>
        );
      })}
    </>
  );
}
