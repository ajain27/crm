import Modal from "../../modal/Modal";
import { trimFieldOnBlur } from "../../../utils/utils";
import ModalActions, { ActionButton } from "../../elements/ModalActions";
import { CRM_TEXT } from "../../../constants/strings";

function ProfileModal({
  currentUser,
  isOpen,
  profileForm,
  setProfileForm,
  onClose,
  onSave,
  onProfileImageChange,
}) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={CRM_TEXT.editProfile}
      style={{ maxWidth: "500px" }}
      actions={
        <ModalActions
          end={
            <>
              <ActionButton label={CRM_TEXT.cancel} onClick={onClose} />
              <ActionButton
                label={CRM_TEXT.saveProfile}
                tone="primary"
                onClick={onSave}
              />
            </>
          }
        />
      }
    >
      <div className="auth-form">
        <label className="auth-field">
          <span>{CRM_TEXT.profilePhoto}</span>
          <div className="profile-image-field">
            <div className="profile-image-preview">
              {profileForm.profileImage ? (
                <img
                  src={profileForm.profileImage}
                  alt={CRM_TEXT.profilePreview}
                  className="profile-image-preview-img"
                />
              ) : (
                <span className="profile-image-preview-fallback">
                  {String(profileForm.firstName || currentUser?.username || "U")
                    .trim()
                    .charAt(0)
                    .toUpperCase()}
                </span>
              )}
            </div>
            <input
              type="file"
              accept="image/*"
              onChange={onProfileImageChange}
            />
            {profileForm.profileImage && (
              <button
                type="button"
                className="secondary-btn profile-photo-clear-btn"
                onClick={() =>
                  setProfileForm((prev) => ({ ...prev, profileImage: "" }))
                }
              >
                {CRM_TEXT.removePhoto}
              </button>
            )}
          </div>
        </label>

        <label className="auth-field">
          <span>{CRM_TEXT.firstName}</span>
          <input
            value={profileForm.firstName}
            onChange={(event) =>
              setProfileForm((prev) => ({
                ...prev,
                firstName: event.target.value,
              }))
            }
            onBlur={trimFieldOnBlur((event) =>
              setProfileForm((prev) => ({
                ...prev,
                firstName: event.target.value,
              })),
            )}
            placeholder={CRM_TEXT.firstName2}
          />
        </label>

        <label className="auth-field">
          <span>{CRM_TEXT.lastName}</span>
          <input
            value={profileForm.lastName}
            onChange={(event) =>
              setProfileForm((prev) => ({
                ...prev,
                lastName: event.target.value,
              }))
            }
            onBlur={trimFieldOnBlur((event) =>
              setProfileForm((prev) => ({
                ...prev,
                lastName: event.target.value,
              })),
            )}
            placeholder={CRM_TEXT.lastName2}
          />
        </label>
      </div>
    </Modal>
  );
}

export default ProfileModal;
