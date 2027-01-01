import { useState, useEffect, useRef } from "react";
import { MAX_PROFILE_IMAGE_SIZE, createProfileForm } from "../crmConfig";
import { updateUserProfile } from "../../../../firebase/firestoreService";
import { CRM_TEXT } from "../../../../constants/strings.js";

export function useProfileManager({
  currentUser,
  setCurrentUser,
  sessionStorageKey,
}) {
  const [profileForm, setProfileForm] = useState(() =>
    createProfileForm(currentUser),
  );
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef(null);

  useEffect(() => {
    setProfileForm(createProfileForm(currentUser));
  }, [
    currentUser?.firstName,
    currentUser?.lastName,
    currentUser?.profileImage,
  ]);

  useEffect(() => {
    function handleClickOutside(event) {
      // The menu itself is rendered outside the card (over the page).
      if (
        !profileMenuRef.current?.contains(event.target) &&
        !event.target.closest?.(".sb-profile-menu")
      ) {
        setIsProfileMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function handleSaveProfile() {
    if (!currentUser?.id) return;

    try {
      const updatedNames = await updateUserProfile({
        id: currentUser.id,
        firstName: profileForm.firstName,
        lastName: profileForm.lastName,
        profileImage: profileForm.profileImage,
      });

      const nextUser = { ...currentUser, ...updatedNames };
      sessionStorage.setItem(sessionStorageKey, JSON.stringify(nextUser));
      setCurrentUser(nextUser);
      setIsProfileModalOpen(false);
      setIsProfileMenuOpen(false);
    } catch (error) {
      console.error("Failed to update profile", error);
      alert(CRM_TEXT.unableToUpdateProfileCheckYour);
    }
  }

  function handleProfileImageChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert(CRM_TEXT.pleaseChooseAnImageFileFor);
      event.target.value = "";
      return;
    }

    if (file.size > MAX_PROFILE_IMAGE_SIZE) {
      alert(CRM_TEXT.profilePhotoMustBeSmallerThan);
      event.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setProfileForm((prev) => ({
        ...prev,
        profileImage: typeof reader.result === "string" ? reader.result : "",
      }));
    };
    reader.readAsDataURL(file);
    event.target.value = "";
  }

  return {
    profileForm,
    setProfileForm,
    isProfileModalOpen,
    setIsProfileModalOpen,
    isProfileMenuOpen,
    setIsProfileMenuOpen,
    profileMenuRef,
    handleSaveProfile,
    handleProfileImageChange,
  };
}
