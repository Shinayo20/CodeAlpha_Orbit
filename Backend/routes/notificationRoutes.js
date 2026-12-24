const express = require('express');
const { protect } = require('../middlewares/authMiddleware');
const { getNotifications, markAsRead, markAllAsRead, deleteNotification, deleteAllNotifications } = require('../controllers/notificationController');
const validateSchema = require('../middlewares/validateSchema');
const { idParams } = require('../validators/postValidator');

const router = express.Router();

router.use(protect);

//get all notifications
router.get('/', getNotifications);

//mark as read
router.patch('/read-all', markAllAsRead);
router.patch('/:id/read', validateSchema(idParams, 'params'), markAsRead);

//delete notifications
router.delete('/delete-all', deleteAllNotifications);
router.delete('/:id/delete', validateSchema(idParams, 'params'), deleteNotification);

module.exports = router;
