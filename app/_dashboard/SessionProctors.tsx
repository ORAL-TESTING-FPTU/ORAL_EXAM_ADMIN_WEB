import { LuPlus, LuUserCheck, LuX } from 'react-icons/lu';
import DropdownSelect from '@/components/DropdownSelect';
import { canOperateExams } from '@/utils/permissions';
import { type useSessionDetails } from './useSessionDetails';
import { type Dashboard } from './useDashboard';

export function SessionProctors({
  dashboard,
  details,
}: {
  dashboard: Dashboard;
  details: ReturnType<typeof useSessionDetails>;
}) {
  const { user, busy, selected } = dashboard;
  const { assignedProctorId, setAssignedProctorId, availableProctors, assignProctor, removeProctor } = details;
  return (
    <section className="participant-section proctor-section">
      <div className="roster-head participant-head">
        <div className="participant-heading">
          <span className="participant-icon proctor">
            <LuUserCheck aria-hidden="true" />
          </span>
          <div>
            <h3>Giám thị</h3>
            <span>Nhân sự được phân công vào ca</span>
          </div>
        </div>
        <span className="participant-count">{selected.proctors.length} giám thị</span>
      </div>
      {canOperateExams(user.role) &&
      ['DRAFT', 'SCHEDULED', 'COMPLETED'].includes(selected.status) &&
      availableProctors.length ? (
        <form className="inline-form assign-form" onSubmit={(event) => void assignProctor(event)}>
          <DropdownSelect
            className="assign-form-dropdown"
            name="userId"
            required
            value={assignedProctorId}
            onChange={setAssignedProctorId}
            options={availableProctors.map((proctor) => ({
              value: proctor.id,
              label: proctor.fullName,
              secondaryLabel: proctor.email,
              searchText: `${proctor.fullName} ${proctor.email}`,
            }))}
            placeholder="Chọn giám thị"
            ariaLabel="Chọn giám thị"
            searchable
            searchPlaceholder="Tìm giám thị..."
          />
          <button className="button secondary" disabled={busy}>
            <LuPlus aria-hidden="true" />
            Phân công
          </button>
          <span className="assign-hint">Chỉ giám thị đang hoạt động và chưa có trong ca mới hiển thị.</span>
        </form>
      ) : null}
      {selected.proctors.length ? (
        <div className="proctor-list">
          {selected.proctors.map((proctor) => (
            <div className="proctor-chip" key={proctor.id}>
              <span className="avatar small">{proctor.fullName.slice(0, 1)}</span>
              <span>
                <strong>{proctor.fullName}</strong>
                <small>{proctor.email}</small>
              </span>
              {canOperateExams(user.role) && ['DRAFT', 'SCHEDULED', 'COMPLETED'].includes(selected.status) ? (
                <button
                  className="remove-assignment"
                  type="button"
                  aria-label={`Bỏ phân công ${proctor.fullName}`}
                  onClick={() => void removeProctor(proctor.id)}
                >
                  <LuX aria-hidden="true" />
                </button>
              ) : null}
            </div>
          ))}
        </div>
      ) : (
        <div className="participant-empty">
          <LuUserCheck aria-hidden="true" />
          <span>Chưa phân công giám thị</span>
          <small>Giám thị được phân công sẽ hiển thị tại đây.</small>
        </div>
      )}
    </section>
  );
}
