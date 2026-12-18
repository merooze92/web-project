// Get Judge Identity
export const getJudgeIdentity = async (req, res) => {
  try {
    res.status(200).json({
      message: "Judge identity loaded successfully.",
      judge: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        university: req.user.university,
        role: req.user.role
      }
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to load judge identity.",
      error: error.message
    });
  }
};