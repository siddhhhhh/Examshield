import { UserModel } from '../models/User.js';
import { SUCCESS_MESSAGES, ERROR_MESSAGES } from '../constants.js';

export const getAllUsers = async (req, res, next) => {
  try {
    const users = await UserModel.findAll();
    res.status(200).json({
      success: true,
      data: users,
      count: users.length,
    });
  } catch (error) {
    next(error);
  }
};

export const getUserById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const user = await UserModel.findById(id);

    if (!user) {
      return res.status(404).json({
        success: false,
        error: {
          message: ERROR_MESSAGES.NOT_FOUND,
        },
      });
    }

    res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

export const createUser = async (req, res, next) => {
  try {
    const user = await UserModel.create(req.body);
    res.status(201).json({
      success: true,
      message: SUCCESS_MESSAGES.CREATED,
      data: user,
    });
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(409).json({
        success: false,
        error: {
          message: 'User with this email already exists',
        },
      });
    }
    next(error);
  }
};

export const updateUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const user = await UserModel.update(id, req.body);

    res.status(200).json({
      success: true,
      message: SUCCESS_MESSAGES.UPDATED,
      data: user,
    });
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({
        success: false,
        error: {
          message: ERROR_MESSAGES.NOT_FOUND,
        },
      });
    }
    next(error);
  }
};

export const deleteUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    await UserModel.delete(id);

    res.status(200).json({
      success: true,
      message: SUCCESS_MESSAGES.DELETED,
    });
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({
        success: false,
        error: {
          message: ERROR_MESSAGES.NOT_FOUND,
        },
      });
    }
    next(error);
  }
};
