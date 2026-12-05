import Modal from './Modal.jsx';

/** Jendela konfirmasi sebelum aksi penting (keluar, nonaktifkan, dll). */
export default function ConfirmDialog({ title, message, confirmText = 'Ya, lanjutkan', danger = false, onConfirm, onClose }) {
  return (
    <Modal title={title} onClose={onClose}>
      <div className="form">
        <p className="confirm-msg">{message}</p>
        <div className="form-actions">
          <button type="button" className="btn ghost" onClick={onClose} autoFocus>
            Batal
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'danger' : 'primary'}`}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </Modal>
  );
}
