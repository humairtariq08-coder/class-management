"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { initialAuthFormState } from "@/features/auth/validation";
import type { AuthorizationProfile, Role } from "@/features/auth/types";
import { updateUserAccessAction } from "@/server/actions/administration";

const roles: Role[] = ["STUDENT", "CR", "TEACHER", "ADMIN"];
const courseIds = [
  "software-engineering",
  "database-systems",
  "computer-networks",
  "algorithms",
  "quality-assurance",
  "computer-networks-lab",
];

export function UserAccessForm({ profile }: { profile: AuthorizationProfile }) {
  const [state, action, pending] = useActionState(
    updateUserAccessAction,
    initialAuthFormState,
  );
  return (
    <form action={action} className="access-form">
      <input name="userId" type="hidden" value={profile.id} />
      <div className="access-form-row">
        <label>
          Account state
          <select name="accountState" defaultValue={profile.accountState}>
            <option value="PENDING">Pending</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
        </label>
        <fieldset>
          <legend>Roles</legend>
          {roles.map((role) => (
            <label key={role}>
              <input
                defaultChecked={profile.roles.includes(role)}
                name="roles"
                type="checkbox"
                value={role}
              />
              {role}
            </label>
          ))}
        </fieldset>
      </div>
      <fieldset>
        <legend>Section membership</legend>
        <label>
          <input
            defaultChecked={profile.sectionIds.includes("bscs-5-a")}
            name="sectionIds"
            type="checkbox"
            value="bscs-5-a"
          />
          BSCS Semester 5 · Section A
        </label>
      </fieldset>
      <details>
        <summary>Course enrollment and teaching assignments</summary>
        <div className="course-access-grid">
          {courseIds.map((courseId) => (
            <div key={courseId}>
              <strong>{courseId}</strong>
              <label>
                <input
                  defaultChecked={profile.courseIds.includes(courseId)}
                  name="courseIds"
                  type="checkbox"
                  value={courseId}
                />
                Student access
              </label>
              <label>
                <input
                  defaultChecked={profile.teachingCourseIds.includes(courseId)}
                  name="teachingCourseIds"
                  type="checkbox"
                  value={courseId}
                />
                Teaching access
              </label>
            </div>
          ))}
        </div>
      </details>
      {state.message ? (
        <p className={`form-feedback ${state.status}`} role="status">
          {state.message}
        </p>
      ) : null}
      <Button disabled={pending} type="submit">
        {pending ? "Saving…" : "Save server-controlled access"}
      </Button>
    </form>
  );
}
